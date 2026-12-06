import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiGoneResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { z } from 'zod';

import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { CurrentEnrollment, CurrentEnrollmentTokenHash } from './current-enrollment.decorator.js';
import {
  type EnrollmentMeResponseDto,
  enrollmentMeResponseSchema,
  toEnrollmentMe,
} from './dto/enrollment-me-response.dto.js';
import { enrollmentVerificationResponseSchema } from './dto/enrollment-verification-response.dto.js';
import { EnrollmentTokenGuard } from './enrollment-token.guard.js';
import { getEnrollmentTokenTracker } from './enrollment-token.service.js';
import { EnrollmentsService } from './enrollments.service';
import { Enrollment } from './entities/enrollment.entity.js';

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
  const generatedSchema = z.toJSONSchema(schema, { target: 'openapi-3.0' });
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
  return {
    default: { limit: 60, ttl: minutes(1) },
    short: { limit: 60, ttl: minutes(1), getTracker: getEnrollmentTokenTracker },
  };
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
  @ApiBadRequestResponse({
    description: 'The phone number is not a valid Iranian mobile number.',
  })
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

  @Get('me')
  @UseGuards(EnrollmentTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the current enrollment' })
  @Throttle(enrollmentTokenThrottle())
  @ApiOkResponse({
    description: 'The current enrollment state and applicant data.',
    schema: apiResponseSchema(enrollmentMeResponseSchema),
  })
  @ApiUnauthorizedResponse({ description: 'The enrollment token is missing or invalid.' })
  @ApiGoneResponse({ description: 'The enrollment has expired.' })
  @ApiTooManyRequestsResponse({ description: 'The IP or enrollment token limit was reached.' })
  getMe(@CurrentEnrollment() enrollment: Enrollment): EnrollmentMeResponseDto {
    return toEnrollmentMe(enrollment);
  }

  @Delete('me/token')
  @HttpCode(HttpStatus.OK)
  @UseGuards(EnrollmentTokenGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current enrollment token' })
  @Throttle(enrollmentTokenThrottle())
  @ApiOkResponse({ description: 'The current enrollment token was revoked.' })
  @ApiUnauthorizedResponse({ description: 'The enrollment token is missing or invalid.' })
  async revokeToken(@CurrentEnrollmentTokenHash() tokenHash: string): Promise<void> {
    await this.enrollmentsService.revokeToken(tokenHash);
  }
}
