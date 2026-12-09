export const EMAIL_FORMAT_MESSAGE = 'Enter an email address in the format name@example.com.';

export const isEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());
