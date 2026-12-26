import { httpEnrollmentService } from './http-enrollment-service';
import { mockEnrollmentService } from './mock-enrollment-service';

export const enrollmentService =
  process.env.NEXT_PUBLIC_ENROLLMENT_SERVICE === 'http' ? httpEnrollmentService : mockEnrollmentService;
