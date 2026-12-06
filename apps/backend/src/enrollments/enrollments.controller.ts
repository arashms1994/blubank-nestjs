import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConflictResponse,
  ApiGoneResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { minutes, Throttle } from '@nestjs/throttler';
import { z } from 'zod';

import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  type EnrollmentStateResponseDto,
  enrollmentStateResponseSchema,
} from './dto/enrollment-state-response.dto.js';
import { EnrollmentsService } from './enrollments.service';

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
  if (generatedSchema.$ref === undefined) {
    return generatedSchema;
  }

  const definitionName = generatedSchema.$ref.split('/').at(-1);
  const definitions = generatedSchema.definitions;
  if (
    definitionName === undefined ||
    definitions === null ||
    typeof definitions !== 'object' ||
    Array.isArray(definitions)
  ) {
    throw new Error('Unable to resolve the Zod schema metadata for Swagger');
  }

  const definition = (definitions as Record<string, unknown>)[definitionName];
  if (definition === null || typeof definition !== 'object' || Array.isArray(definition)) {
    throw new Error('Unable to resolve the Zod schema metadata for Swagger');
  }

  return definition as Record<string, unknown>;
}

const enrollmentStateApiResponseSchema = {
  type: 'object',
  required: ['success', 'data', 'meta'],
  properties: {
    success: { type: 'boolean', enum: [true] },
    data: toOpenApiSchema(enrollmentStateResponseSchema),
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
    description: 'The enrollment state after OTP verification.',
    schema: enrollmentStateApiResponseSchema,
  })
  @ApiBadRequestResponse({ description: 'The OTP is invalid, expired, consumed, or locked.' })
  @ApiConflictResponse({ description: 'The enrollment changed or is locked.' })
  @ApiGoneResponse({ description: 'The enrollment has expired.' })
  @ApiTooManyRequestsResponse({ description: 'The IP verification limit was reached.' })
  verify(
    @Body(new ZodValidationPipe(otpVerificationSchema, INVALID_ENROLLMENT_INPUT_MESSAGE))
    body: OtpVerification,
  ): Promise<EnrollmentStateResponseDto> {
    return this.enrollmentsService.verify(body.phoneNumber, body.otp);
  }
}
