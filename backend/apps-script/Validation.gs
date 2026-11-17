function requireText_(value, field, maxLength) {
  const text = String(value == null ? '' : value).trim();
  if (!text || text.length > (maxLength || 200)) {
    const err = new Error('Invalid ' + field + '.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return text;
}

function requireFeatureKey_(value) {
  const key = requireText_(value,'feature key',80);
  if (!/^[a-z][a-z0-9_]*$/.test(key)) {
    const err = new Error('Feature keys must use lowercase letters, numbers and underscores.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return key;
}

function parseBoolean_(value, field) {
  if (value !== true && value !== false) {
    const err = new Error(field + ' must be a boolean.');
    err.code = 'VALIDATION_ERROR'; err.status = 422; throw err;
  }
  return value;
}
