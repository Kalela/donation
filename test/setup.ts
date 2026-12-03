import "reflect-metadata";

// The auth code signs/verifies JWTs with process.env.JWT_SECRET.
// Provide a deterministic secret for the test run.
process.env.JWT_SECRET = process.env.JWT_SECRET ?? "test-jwt-secret";
