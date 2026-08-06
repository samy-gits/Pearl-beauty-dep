const { z } = require('zod');

const adminLoginSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase().trim()),
  password: z.string().min(8).max(200),
});

module.exports = { adminLoginSchema };
