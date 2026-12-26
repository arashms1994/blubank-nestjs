# Enrollment service

The screens use `EnrollmentService` so the teaching template can run without a backend. `mock-enrollment-service.ts` is selected by default; `NEXT_PUBLIC_ENROLLMENT_SERVICE=http` selects the intentionally disconnected HTTP adapter.

The service contract owns enrollment operations and typed failures. The UI translates error codes through `messages.ts`. Keep transport details inside the service adapter, and do not store the OTP or password in the enrollment draft.

The mock service accepts `?scenario=<EnrollmentErrorCode>` during development to demonstrate a service failure. Screen frames use deterministic `?fixture=<state>` values from `design/screen-map.json`; fixtures do not call a real API.

Students can implement the HTTP adapter against the backend after its API contract is available. Preserve the typed return values and call the progress callback during video upload.
