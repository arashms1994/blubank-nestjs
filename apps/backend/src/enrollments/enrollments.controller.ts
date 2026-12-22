import {
  applyDecorators,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiGoneResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';

import { AppException } from '../common/app-exception.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { Enrollment } from './entities/enrollment.entity.js';
import { CurrentEnrollment } from './guards/current-enrollment.decorator.js';
import { EnrollmentTokenGuard } from './guards/enrollment-token.guard.js';
import { birthDateSchema } from './schemas/birth-date.schema.js';
import {
  type EnrollmentPublicIdParamsDto,
  enrollmentPublicIdParamsSchema,
} from './schemas/enrollment-public-id-params.schema.js';
import {
  type EnrollmentResponseDto,
  enrollmentResponseSchema,
  toEnrollmentResponse,
} from './schemas/enrollment-response.schema.js';
import {
  type EnrollmentStateResponseDto,
  enrollmentStateResponseSchema,
} from './schemas/enrollment-state-response.schema.js';
import { enrollmentVerificationResponseSchema } from './schemas/enrollment-verification-response.schema.js';
import { fullNameSchema } from './schemas/full-name.schema.js';
import { nationalCodeSchema } from './schemas/national-code.schema.js';
import {
  type OccupationOptionDto,
  occupationOptionSchema,
  occupationSelectionSchema,
} from './schemas/occupation.schema.js';
import { passwordSchema } from './schemas/password.schema.js';
import { referralCodeSchema } from './schemas/referral-code.schema.js';
import { usernameSchema } from './schemas/username.schema.js';
import {
  extractEnrollmentBearerToken,
  hashEnrollmentToken,
} from './services/enrollment-token.service.js';
import { EnrollmentsService } from './services/enrollments.service.js';

const INVALID_ENROLLMENT_INPUT_MESSAGE = 'شماره همراه یا کد تأیید صحیح نمی‌باشد';

const otpRequestSchema = z.object({
  phoneNumber: z.string().regex(/^09\d{9}$/, INVALID_ENROLLMENT_INPUT_MESSAGE),
});

const otpVerificationSchema = otpRequestSchema.extend({
  otp: z.string().regex(/^\d{6}$/, INVALID_ENROLLMENT_INPUT_MESSAGE),
});

type OtpRequest = z.infer<typeof otpRequestSchema>;
type OtpVerification = z.infer<typeof otpVerificationSchema>;

function toOpenApiSchema(schema: z.ZodType): Record<string, unknown> {
  const generatedSchema = z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    unrepresentable: 'any',
  });
  const definitionsValue = generatedSchema.definitions;
  const definitions =
    definitionsValue !== null &&
    typeof definitionsValue === 'object' &&
    !Array.isArray(definitionsValue)
      ? (definitionsValue as Record<string, unknown>)
      : {};

  function resolveReferences(value: unknown): unknown {
    if (Array.isArray(value)) {
      return value.map(resolveReferences);
    }
    if (value === null || typeof value !== 'object') {
      return value;
    }

    const schemaValue = value as Record<string, unknown>;
    const reference = schemaValue.$ref;
    if (typeof reference === 'string' && reference.startsWith('#/definitions/')) {
      const definition = definitions[reference.slice('#/definitions/'.length)];
      if (definition === undefined) {
        throw new Error('Unable to resolve the Zod schema metadata for Swagger');
      }
      return resolveReferences(definition);
    }

    return Object.fromEntries(
      Object.entries(schemaValue)
        .filter(([key]) => key !== 'definitions')
        .map(([key, child]) => [key, resolveReferences(child)]),
    );
  }

  const rootReference = generatedSchema.$ref;
  if (typeof rootReference === 'string' && rootReference.startsWith('#/definitions/')) {
    const rootDefinition = definitions[rootReference.slice('#/definitions/'.length)];
    if (rootDefinition === undefined) {
      throw new Error('Unable to resolve the Zod schema metadata for Swagger');
    }
    return resolveReferences(rootDefinition) as Record<string, unknown>;
  }

  return resolveReferences(generatedSchema) as Record<string, unknown>;
}

function apiResponseSchema(schema: z.ZodType): Record<string, unknown> {
  return {
    type: 'object',
    required: ['success', 'data', 'meta'],
    properties: {
      success: { type: 'boolean', enum: [true] },
      data: toOpenApiSchema(schema),
      meta: {
        type: 'object',
        required: ['path', 'timestamp', 'requestId'],
        properties: {
          path: { type: 'string' },
          timestamp: { type: 'string', format: 'date-time' },
          requestId: { type: 'string' },
        },
      },
    },
  };
}

function enrollmentTokenThrottle() {
  return { default: { limit: 60, ttl: minutes(1) } };
}

function enrollmentPublicIdApiParam() {
  const schema = toOpenApiSchema(enrollmentPublicIdParamsSchema);
  const properties = schema.properties;
  if (properties === null || typeof properties !== 'object' || Array.isArray(properties)) {
    throw new Error('Unable to resolve the public ID parameter schema for Swagger');
  }
  const publicId = (properties as Record<string, unknown>).publicId;
  if (publicId === null || typeof publicId !== 'object' || Array.isArray(publicId)) {
    throw new Error('Unable to resolve the public ID parameter schema for Swagger');
  }
  return { name: 'publicId', required: true, schema: publicId as Record<string, unknown> };
}

function enrollmentStepRoute(schema: z.ZodType, summary: string) {
  return applyDecorators(
    UseGuards(EnrollmentTokenGuard),
    ApiBearerAuth(),
    ApiOperation({ summary }),
    ApiParam(enrollmentPublicIdApiParam()),
    ApiBody({ schema: toOpenApiSchema(schema) }),
    Throttle(enrollmentTokenThrottle()),
    ApiOkResponse({ schema: apiResponseSchema(enrollmentStateResponseSchema) }),
    ApiBadRequestResponse({ description: 'The request or public ID is invalid.' }),
    ApiConflictResponse({
      description: 'The step is not allowed, the enrollment changed, or a value is taken.',
    }),
    ApiNotFoundResponse({
      description: 'The enrollment does not exist or belongs to another token.',
    }),
    ApiUnauthorizedResponse({ description: 'The enrollment token is missing or invalid.' }),
    ApiGoneResponse({ description: 'The enrollment has expired.' }),
    ApiTooManyRequestsResponse({ description: 'The IP limit was reached.' }),
  );
}

@ApiTags('enrollments')
@Controller('enrollments')
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post('challenge')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Create an enrollment challenge' })
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  @ApiBody({ schema: toOpenApiSchema(otpRequestSchema) })
  @ApiOkResponse({ description: 'The OTP was saved and expires after two minutes.' })
  @ApiBadRequestResponse({ description: 'The phone number is not a valid Iranian mobile number.' })
  @ApiTooManyRequestsResponse({
    description: 'The IP limit, two-minute cooldown, or hourly phone limit was reached.',
  })
  createChallenge(
    @Body(new ZodValidationPipe(otpRequestSchema, INVALID_ENROLLMENT_INPUT_MESSAGE))
    body: OtpRequest,
  ): Promise<void> {
    return this.enrollmentsService.createChallenge(body.phoneNumber);
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify an enrollment OTP' })
  @Throttle({ default: { limit: 5, ttl: minutes(2) } })
  @ApiBody({ schema: toOpenApiSchema(otpVerificationSchema) })
  @ApiOkResponse({
    description: 'An access token and the enrollment state after OTP verification.',
    schema: apiResponseSchema(enrollmentVerificationResponseSchema),
  })
  @ApiBadRequestResponse({ description: 'The OTP is invalid, expired, consumed, or locked.' })
  @ApiConflictResponse({ description: 'The enrollment changed or is locked.' })
  @ApiGoneResponse({ description: 'The enrollment has expired.' })
  @ApiTooManyRequestsResponse({ description: 'The IP verification limit was reached.' })
  verify(
    @Body(new ZodValidationPipe(otpVerificationSchema, INVALID_ENROLLMENT_INPUT_MESSAGE))
    body: OtpVerification,
  ): ReturnType<EnrollmentsService['verify']> {
    return this.enrollmentsService.verify(body.phoneNumber, body.otp);
  }

  @Get('occupations')
  @ApiOperation({ summary: 'List selectable occupations' })
  @Throttle({ default: { limit: 60, ttl: minutes(1) } })
  @ApiOkResponse({
    description: 'The occupations available for enrollment.',
    schema: apiResponseSchema(z.array(occupationOptionSchema)),
  })
  @ApiTooManyRequestsResponse({ description: 'The IP limit was reached.' })
  async listOccupations(): Promise<OccupationOptionDto[]> {
    const occupations = await this.enrollmentsService.listOccupations();
    return occupations.map(({ code, label, category }) => ({ code, label, category }));
  }

  @Get(':publicId')
  @UseGuards(EnrollmentTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get an enrollment by public ID' })
  @ApiParam(enrollmentPublicIdApiParam())
  @Throttle(enrollmentTokenThrottle())
  @ApiOkResponse({
    description: 'The enrollment state and applicant data.',
    schema: apiResponseSchema(enrollmentResponseSchema),
  })
  @ApiBadRequestResponse({ description: 'The public ID is not a valid UUID.' })
  @ApiConflictResponse({ description: 'The enrollment changed.' })
  @ApiNotFoundResponse({
    description: 'The enrollment does not exist or belongs to another token.',
  })
  @ApiUnauthorizedResponse({ description: 'The enrollment token is missing or invalid.' })
  @ApiGoneResponse({ description: 'The enrollment has expired.' })
  @ApiTooManyRequestsResponse({ description: 'The IP limit was reached.' })
  getEnrollment(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @CurrentEnrollment() enrollment: Enrollment,
  ): EnrollmentResponseDto {
    return toEnrollmentResponse(enrollment);
  }

  @Put(':publicId/national-code')
  @enrollmentStepRoute(nationalCodeSchema, 'Set the enrollment national code')
  setNationalCode(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(nationalCodeSchema)) body: z.infer<typeof nationalCodeSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setNationalCode(enrollment, body);
  }

  @Put(':publicId/full-name')
  @enrollmentStepRoute(fullNameSchema, 'Set the enrollment full name')
  setFullName(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(fullNameSchema)) body: z.infer<typeof fullNameSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setFullName(enrollment, body);
  }

  @Put(':publicId/birth-date')
  @enrollmentStepRoute(birthDateSchema, 'Set the enrollment birth date')
  setBirthDate(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(birthDateSchema)) body: z.infer<typeof birthDateSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setBirthDate(enrollment, body);
  }

  @Put(':publicId/referral-code')
  @enrollmentStepRoute(referralCodeSchema, 'Set or skip the enrollment referral code')
  setReferralCode(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(referralCodeSchema)) body: z.infer<typeof referralCodeSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setReferralCode(enrollment, body);
  }

  @Put(':publicId/username')
  @enrollmentStepRoute(usernameSchema, 'Set the enrollment username')
  setUsername(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(usernameSchema)) body: z.infer<typeof usernameSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setUsername(enrollment, body);
  }

  @Put(':publicId/password')
  @enrollmentStepRoute(passwordSchema, 'Set the enrollment password')
  setPassword(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(passwordSchema)) body: z.infer<typeof passwordSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setPassword(enrollment, body);
  }

  @Put(':publicId/occupation')
  @enrollmentStepRoute(occupationSelectionSchema, 'Set the enrollment occupation')
  setOccupation(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @Body(new ZodValidationPipe(occupationSelectionSchema))
    body: z.infer<typeof occupationSelectionSchema>,
    @CurrentEnrollment() enrollment: Enrollment,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.setOccupation(enrollment, body);
  }

  @Put(':publicId/video')
  @UseGuards(EnrollmentTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload the enrollment video verification' })
  @ApiParam(enrollmentPublicIdApiParam())
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['video'],
      properties: { video: { type: 'string', format: 'binary' } },
    },
  })
  @Throttle({ default: { limit: 3, ttl: minutes(1) } })
  @ApiOkResponse({ schema: apiResponseSchema(enrollmentStateResponseSchema) })
  @ApiBadRequestResponse({ description: 'A multipart video file is required.' })
  @ApiConflictResponse({ description: 'The video step is not allowed or enrollment changed.' })
  @ApiNotFoundResponse({
    description: 'The enrollment does not exist or belongs to another token.',
  })
  @ApiUnauthorizedResponse({ description: 'The enrollment token is missing or invalid.' })
  @ApiGoneResponse({ description: 'The enrollment has expired.' })
  @ApiResponse({ status: HttpStatus.PAYLOAD_TOO_LARGE, description: 'The video exceeds 20 MB.' })
  @ApiResponse({
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    description: 'The video type is not allowed.',
  })
  @ApiTooManyRequestsResponse({ description: 'The IP limit was reached.' })
  uploadVideo(
    @Param(new ZodValidationPipe(enrollmentPublicIdParamsSchema))
    _params: EnrollmentPublicIdParamsDto,
    @CurrentEnrollment() enrollment: Enrollment,
    @Req() request: FastifyRequest,
  ): Promise<EnrollmentStateResponseDto> {
    const token = extractEnrollmentBearerToken(request.headers.authorization);
    if (token === null) {
      throw new AppException(
        'ENROLLMENT_TOKEN_INVALID',
        HttpStatus.UNAUTHORIZED,
        'اعتبار دسترسی ثبت‌نام نامعتبر یا منقضی شده است',
      );
    }

    return this.enrollmentsService.uploadVideo(enrollment, request, hashEnrollmentToken(token));
  }
}
