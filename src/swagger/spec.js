/**
 * Definisi OpenAPI 3 untuk First App REST API.
 * Endpoint API berada di bawah base path /api pada server.
 */

const ENVELOPE_REF = '#/components/schemas/Envelope';

const ENVELOPE = {
  type: 'object',
  description: 'Envelope response standar. Field data/error/errors dihilangkan bila kosong.',
  properties: {
    success: { type: 'boolean' },
    message: { type: 'string' },
    data: {},
    error: { type: 'string' },
    errors: { type: 'array', items: { $ref: '#/components/schemas/FieldError' } },
  },
  required: ['success', 'message'],
};

const USER = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    uuid: { type: 'string', format: 'uuid' },
    name: { type: 'string', example: 'Budi Santoso' },
    email: { type: 'string', format: 'email', example: 'budi@example.com' },
    phone: { type: 'string', example: '081234567890' },
  },
};

const LOGIN = {
  type: 'object',
  properties: {
    access_token: { type: 'string' },
    refresh_token: { type: 'string' },
    expires_in: { type: 'integer', example: 900 },
    token_type: { type: 'string', example: 'Bearer' },
    user: { $ref: '#/components/schemas/UserResponse' },
  },
};

const CATEGORY = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    category: { type: 'string', example: 'Teknologi' },
    created_at: { type: 'string', example: '2025-01-01T10:00:00+07:00' },
    updated_at: { type: 'string', example: '2025-01-01T10:00:00+07:00' },
  },
};

const POST = {
  type: 'object',
  properties: {
    id: { type: 'integer', example: 1 },
    title: { type: 'string', example: 'Judul Post' },
    content: { type: 'string', example: 'Isi post minimal tiga karakter' },
    category_id: { type: 'integer', example: 1 },
    category: { $ref: '#/components/schemas/CategoryResponse' },
    created_at: { type: 'string', example: '2025-01-01T10:00:00+07:00' },
    updated_at: { type: 'string', example: '2025-01-01T10:00:00+07:00' },
  },
};

const HEALTH = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['ok', 'degraded'] },
    database: { type: 'string', enum: ['ok', 'down'] },
    redis: { type: 'string', enum: ['ok', 'down'] },
  },
};

const SCHEMAS = {
  Envelope: ENVELOPE,
  FieldError: {
    type: 'object',
    properties: {
      field: { type: 'string', example: 'Email' },
      message: { type: 'string', example: 'Must be a valid email address' },
    },
  },
  ErrorEnvelope: {
    allOf: [{ $ref: ENVELOPE_REF }],
    example: {
      success: false,
      message: 'Validation error',
      errors: [{ field: 'Email', message: 'Must be a valid email address' }],
    },
  },
  UserResponse: USER,
  LoginResponse: LOGIN,
  CategoryResponse: CATEGORY,
  PostResponse: POST,
  HealthResponse: HEALTH,
  RegisterRequest: {
    type: 'object',
    required: ['name', 'email', 'phone', 'password', 'confirm_password'],
    properties: {
      name: { type: 'string', minLength: 2, maxLength: 100 },
      email: { type: 'string', format: 'email', maxLength: 255 },
      phone: { type: 'string', minLength: 10, maxLength: 15 },
      password: { type: 'string', minLength: 8, maxLength: 100 },
      confirm_password: { type: 'string', description: 'Harus sama dengan password' },
    },
  },
  VerifyEmailRequest: {
    type: 'object',
    required: ['email', 'otp'],
    properties: {
      email: { type: 'string', format: 'email', maxLength: 255 },
      otp: { type: 'string', description: '6 digit', example: '123456' },
    },
  },
  ResendOTPRequest: {
    type: 'object',
    required: ['email'],
    properties: { email: { type: 'string', format: 'email', maxLength: 255 } },
  },
  LoginRequest: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email', maxLength: 255 },
      password: { type: 'string', minLength: 8, maxLength: 100 },
    },
  },
  RefreshRequest: {
    type: 'object',
    required: ['refresh_token'],
    properties: { refresh_token: { type: 'string' } },
  },
  LogoutRequest: {
    type: 'object',
    required: ['refresh_token'],
    properties: { refresh_token: { type: 'string' } },
  },
  ForgotPasswordRequest: {
    type: 'object',
    required: ['email'],
    properties: { email: { type: 'string', format: 'email', maxLength: 255 } },
  },
  ResetPasswordRequest: {
    type: 'object',
    required: ['email', 'otp', 'password', 'confirm_password'],
    properties: {
      email: { type: 'string', format: 'email', maxLength: 255 },
      otp: { type: 'string', description: '6 digit' },
      password: { type: 'string', minLength: 8, maxLength: 100 },
      confirm_password: { type: 'string', description: 'Harus sama dengan password' },
    },
  },
  CreateCategoryRequest: {
    type: 'object',
    required: ['category'],
    properties: { category: { type: 'string', minLength: 2, maxLength: 100 } },
  },
  UpdateCategoryRequest: {
    type: 'object',
    required: ['category'],
    properties: { category: { type: 'string', minLength: 2, maxLength: 100 } },
  },
  CreatePostRequest: {
    type: 'object',
    required: ['title', 'content', 'category_id'],
    properties: {
      title: { type: 'string', minLength: 3, maxLength: 255 },
      content: { type: 'string', minLength: 3 },
      category_id: { type: 'integer', minimum: 1 },
    },
  },
  UpdatePostRequest: {
    type: 'object',
    required: ['title', 'content', 'category_id'],
    properties: {
      title: { type: 'string', minLength: 3, maxLength: 255 },
      content: { type: 'string', minLength: 3 },
      category_id: { type: 'integer', minimum: 1 },
    },
  },
};

function envelopeResponse(description) {
  return {
    description,
    content: { 'application/json': { schema: { $ref: ENVELOPE_REF } } },
  };
}

function dataResponse(description, schemaRef, isList = false) {
  const data = isList
    ? { type: 'array', items: { $ref: schemaRef } }
    : { $ref: schemaRef };

  return {
    description,
    content: {
      'application/json': {
        schema: {
          allOf: [
            { $ref: ENVELOPE_REF },
            { type: 'object', properties: { data } },
          ],
        },
      },
    },
  };
}

function textResponse(description, example) {
  return {
    description,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          properties: { message: { type: 'string', example } },
        },
      },
    },
  };
}

function jsonBody(schemaRef) {
  return {
    required: true,
    content: { 'application/json': { schema: { $ref: schemaRef } } },
  };
}

function pathId(description) {
  return {
    name: 'id',
    in: 'path',
    required: true,
    description,
    schema: { type: 'integer', minimum: 1 },
  };
}

const RATE_LIMITED = envelopeResponse('Terlalu banyak request (429 Too many requests. Please slow down.)');
const UNAUTHORIZED = envelopeResponse('Missing/invalid bearer token');
const VALIDATION = envelopeResponse('Validation error atau Invalid request body');

const AUTH_SECURITY = [];
const BEARER_SECURITY = [{ BearerAuth: [] }];

export const spec = {
  openapi: '3.0.3',
  info: {
    title: 'First App REST API',
    version: '1.0',
    description: [
      'REST API contoh clean architecture: Express 5, PostgreSQL (SQL mentah via `pg`), Redis, dan JWT.',
      '',
      'Arsitektur berlapis: routes → controllers → services → repositories → PostgreSQL.',
      'Semua response memakai envelope standar `{ success, message, data?, error?, errors? }` —',
      'kecuali `GET /` yang mengembalikan `{ "message": "Hello World!" }` tanpa envelope.',
      'ID pada path divalidasi sebagai bilangan bulat positif; nilai tidak valid diperlakukan sebagai tidak ditemukan (404).',
    ].join('\n'),
  },
  servers: [{ url: 'http://localhost:3000', description: 'Server lokal' }],
  tags: [
    { name: 'Health', description: 'Health check dependency' },
    { name: 'Auth', description: 'Registrasi, verifikasi email, login, refresh token, reset password' },
    { name: 'Posts', description: 'CRUD post (wajib bearer token)' },
    { name: 'Categories', description: 'CRUD category (wajib bearer token)' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: SCHEMAS,
  },
  paths: {
    '/': {
      get: {
        tags: ['Health'],
        summary: 'Hello World',
        description: 'Selalu 200 dengan body `{"message":"Hello World!"}` tanpa envelope.',
        security: AUTH_SECURITY,
        responses: {
          200: textResponse('Hello World', 'Hello World!'),
        },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        description: 'Memeriksa status server beserta koneksi database dan Redis (timeout 2 detik).',
        security: AUTH_SECURITY,
        responses: {
          200: dataResponse('Service healthy', '#/components/schemas/HealthResponse'),
          503: envelopeResponse('Service unhealthy (status degraded)'),
        },
      },
    },

    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register new user',
        description:
          'Mendaftarkan user baru dengan `is_active=false` lalu mengirim OTP 6 digit ke email. ' +
          'Rate limit 5 req/detik dengan burst 10 per IP.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/RegisterRequest'),
        responses: {
          201: dataResponse('User registered successfully. Please check your email for OTP verification code.', '#/components/schemas/UserResponse'),
          400: envelopeResponse('Email already registered / Phone number already registered / Password and confirm password do not match / Validation error'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to register user'),
        },
      },
    },
    '/api/auth/verify-email': {
      post: {
        tags: ['Auth'],
        summary: 'Verify email with OTP',
        description: 'Memverifikasi OTP registrasi; akun menjadi aktif dan bisa login.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/VerifyEmailRequest'),
        responses: {
          200: dataResponse('Email verified successfully. You can now login.', '#/components/schemas/UserResponse'),
          400: envelopeResponse('Email already verified / Invalid OTP code / OTP has expired. Please request a new one / Maximum OTP attempts exceeded. Please request a new one / OTP not found. Please request a new one'),
          404: envelopeResponse('User not found'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to verify email'),
        },
      },
    },
    '/api/auth/resend-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Resend OTP verification',
        description: 'Mengirim ulang kode OTP verifikasi ke email user yang belum terverifikasi.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/ResendOTPRequest'),
        responses: {
          200: envelopeResponse('OTP sent successfully. Please check your email.'),
          400: envelopeResponse('Email already verified / Validation error'),
          404: envelopeResponse('User not found'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to resend OTP'),
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login user',
        description: 'Login dengan email dan password; mengembalikan access token JWT dan refresh token.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/LoginRequest'),
        responses: {
          200: dataResponse('Login successfully', '#/components/schemas/LoginResponse'),
          400: VALIDATION,
          401: envelopeResponse('Invalid email or password'),
          403: envelopeResponse('Email not verified. Please verify your email with OTP first / User account is inactive'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to login'),
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access token',
        description: 'Menukar refresh token valid dengan pair baru (rotasi); token lama langsung di-revoke.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/RefreshRequest'),
        responses: {
          200: dataResponse('Token refreshed successfully', '#/components/schemas/LoginResponse'),
          400: VALIDATION,
          401: envelopeResponse('Invalid or expired refresh token'),
          403: envelopeResponse('User account is inactive'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to refresh token'),
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout user',
        description: 'Me-revoke refresh token. Idempoten: token yang sudah revoked tetap 200.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/LogoutRequest'),
        responses: {
          200: envelopeResponse('Logged out successfully'),
          400: envelopeResponse('Invalid refresh token / Validation error'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to logout'),
        },
      },
    },
    '/api/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Forgot password',
        description:
          'Mengirim OTP reset password. Selalu 200 meskipun email tidak terdaftar (anti-enumeration).',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/ForgotPasswordRequest'),
        responses: {
          200: envelopeResponse('If the email is registered, a password reset OTP has been sent to your email.'),
          400: VALIDATION,
          429: RATE_LIMITED,
        },
      },
    },
    '/api/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset password',
        description: 'Memverifikasi OTP reset password, mengganti password, lalu me-revoke semua refresh token user.',
        security: AUTH_SECURITY,
        requestBody: jsonBody('#/components/schemas/ResetPasswordRequest'),
        responses: {
          200: envelopeResponse('Password reset successfully. Please login with your new password.'),
          400: envelopeResponse('Invalid OTP code / OTP has expired. Please request a new one / Maximum OTP attempts exceeded. Please request a new one / OTP not found. Please request a new one / Password and confirm password do not match / Validation error'),
          404: envelopeResponse('User not found'),
          429: RATE_LIMITED,
          500: envelopeResponse('Failed to reset password'),
        },
      },
    },

    '/api/posts': {
      get: {
        tags: ['Posts'],
        summary: 'Get all posts',
        description: 'Mengambil semua post beserta relasi category (urut id menurun).',
        security: BEARER_SECURITY,
        responses: {
          200: dataResponse('Lists Data Posts', '#/components/schemas/PostResponse', true),
          401: UNAUTHORIZED,
          500: envelopeResponse('Failed to fetch posts'),
        },
      },
      post: {
        tags: ['Posts'],
        summary: 'Create a post',
        description: 'Membuat post baru; `category_id` wajib merujuk category yang ada.',
        security: BEARER_SECURITY,
        requestBody: jsonBody('#/components/schemas/CreatePostRequest'),
        responses: {
          201: dataResponse('Post Created Successfully', '#/components/schemas/PostResponse'),
          400: VALIDATION,
          401: UNAUTHORIZED,
          404: envelopeResponse('Category not found!'),
          500: envelopeResponse('Failed to create post'),
        },
      },
    },
    '/api/posts/{id}': {
      parameters: [pathId('Post ID')],
      get: {
        tags: ['Posts'],
        summary: 'Get post by ID',
        description: 'Mengambil detail satu post beserta category.',
        security: BEARER_SECURITY,
        responses: {
          200: dataResponse('Detail Data Post By ID : {id}', '#/components/schemas/PostResponse'),
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found!'),
          500: envelopeResponse('Failed to fetch post'),
        },
      },
      put: {
        tags: ['Posts'],
        summary: 'Update a post',
        description: 'Mengubah title, content, dan category_id post.',
        security: BEARER_SECURITY,
        requestBody: jsonBody('#/components/schemas/UpdatePostRequest'),
        responses: {
          200: dataResponse('Post Updated Successfully', '#/components/schemas/PostResponse'),
          400: VALIDATION,
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found! / Category not found!'),
          500: envelopeResponse('Failed to update post'),
        },
      },
      delete: {
        tags: ['Posts'],
        summary: 'Delete a post',
        description: 'Hard delete post berdasarkan ID.',
        security: BEARER_SECURITY,
        responses: {
          200: envelopeResponse('Post Deleted Successfully'),
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found!'),
          500: envelopeResponse('Failed to delete post'),
        },
      },
    },

    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'Get all categories',
        description: 'Mengambil semua category yang belum dihapus (soft delete).',
        security: BEARER_SECURITY,
        responses: {
          200: dataResponse('Lists Data Categories', '#/components/schemas/CategoryResponse', true),
          401: UNAUTHORIZED,
          500: envelopeResponse('Failed to fetch categories'),
        },
      },
      post: {
        tags: ['Categories'],
        summary: 'Create a category',
        description: 'Membuat category baru dengan nama 2–100 karakter.',
        security: BEARER_SECURITY,
        requestBody: jsonBody('#/components/schemas/CreateCategoryRequest'),
        responses: {
          201: dataResponse('Category Created Successfully', '#/components/schemas/CategoryResponse'),
          400: VALIDATION,
          401: UNAUTHORIZED,
          500: envelopeResponse('Failed to create category'),
        },
      },
    },
    '/api/categories/{id}': {
      parameters: [pathId('Category ID')],
      get: {
        tags: ['Categories'],
        summary: 'Get category by ID',
        description: 'Mengambil detail satu category.',
        security: BEARER_SECURITY,
        responses: {
          200: dataResponse('Detail Data Category By ID : {id}', '#/components/schemas/CategoryResponse'),
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found!'),
          500: envelopeResponse('Failed to fetch category'),
        },
      },
      put: {
        tags: ['Categories'],
        summary: 'Update a category',
        description: 'Mengubah nama category.',
        security: BEARER_SECURITY,
        requestBody: jsonBody('#/components/schemas/UpdateCategoryRequest'),
        responses: {
          200: dataResponse('Category Updated Successfully', '#/components/schemas/CategoryResponse'),
          400: VALIDATION,
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found!'),
          500: envelopeResponse('Failed to update category'),
        },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Delete a category',
        description: 'Soft delete: `deleted_at` diisi, row tetap ada.',
        security: BEARER_SECURITY,
        responses: {
          200: envelopeResponse('Category Deleted Successfully'),
          401: UNAUTHORIZED,
          404: envelopeResponse('Record not found!'),
          500: envelopeResponse('Failed to delete category'),
        },
      },
    },
  },
};

export default spec;
