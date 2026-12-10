// Input validation written by hand (express-validator and validator are not allowed)
// Every function returns an error message (string), or null when the value is valid

const sanitizeInput = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim().toLowerCase();
};

// Removes spaces at the start and end, but keeps the letter case
const cleanText = (value) => {
    if (typeof value !== 'string') return '';
    return value.trim();
};

const isValidEmail = (email) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return typeof email === 'string' && emailRegex.test(email);
};

const isStrongPassword = (password) => {
    if (typeof password !== 'string') return false;

    const passRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;
    return passRegex.test(password);
};

const validateRequired = (fields, requiredKeys) => {
    for (const key of requiredKeys) {
        if (typeof fields[key] !== 'string' ||
            !fields[key].trim()) {
            return `${key} is required`;
        }
    }
    return null;
};

const validateEmail = (email) => {
    if (!email) return 'Email is required';
    if (!isValidEmail(email)) return 'Invalid email format';
    if (email.length > 255) return 'Email is too long';
    return null;
};

const validatePassword = (password) => {
    if (!password) return 'Password is required';
    if (!isStrongPassword(password)) {
        return 'Password must have 8+ chars, upper, lower, number, and special char';
    }
    return null;
};

// Checks the length of a text field, for example a title of 3 to 100 characters
const validateLength = (value, fieldName, min, max) => {
    if (typeof value !== 'string' || value.trim().length < min) {
        return `${fieldName} must be at least ${min} characters`;
    }
    if (value.trim().length > max) {
        return `${fieldName} must be at most ${max} characters`;
    }
    return null;
};

// Checks that a value is one of the allowed options, for example a priority
const validateEnum = (value, fieldName, allowedValues) => {
    if (!allowedValues.includes(value)) {
        return `${fieldName} must be one of: ${allowedValues.join(', ')}`;
    }
    return null;
};

// Checks a number is inside a range, for example bedrooms from 0 to 20
const validateNumber = (value, fieldName, min, max, wholeNumber) => {
    const number = Number(value);

    if (value === undefined || value === null || value === '' || Number.isNaN(number)) {
        return `${fieldName} must be a number`;
    }
    if (wholeNumber && !Number.isInteger(number)) {
        return `${fieldName} must be a whole number`;
    }
    if (number < min || number > max) {
        return `${fieldName} must be between ${min} and ${max}`;
    }
    return null;
};

// Phone numbers: 7 to 15 digits, an optional + at the start
const validatePhone = (phone) => {
    const phoneRegex = /^\+?\d{7,15}$/;
    if (typeof phone !== 'string' || !phoneRegex.test(phone)) {
        return 'Phone must be 7 to 15 digits';
    }
    return null;
};

// Dates must look like YYYY-MM-DD and be a real date
const validateDate = (value, fieldName) => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (typeof value !== 'string' || !dateRegex.test(value)) {
        return `${fieldName} must be a date in the format YYYY-MM-DD`;
    }

    const date = new Date(value + 'T00:00:00Z');
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
        return `${fieldName} is not a valid date`;
    }
    return null;
};

// IDs in the URL (req.params.id) must be positive whole numbers
const isValidId = (value) => {
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0;
};

module.exports = {
    sanitizeInput,
    cleanText,
    isValidEmail,
    isStrongPassword,
    validateRequired,
    validateEmail,
    validatePassword,
    validateLength,
    validateEnum,
    validateNumber,
    validatePhone,
    validateDate,
    isValidId
};
