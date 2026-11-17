const FEATURE_STATES = {PLANNED:'PLANNED',AVAILABLE:'AVAILABLE',DEPRECATED:'DEPRECATED'};
const SUBSCRIPTION_ALLOWED_STATES = ['TRIAL','ACTIVE','PAYMENT_DUE'];

function evaluateFeatureAccess_(principal, feature, subscription, planEntitled, assignment, now) {
  if (!principal || !principal.userId || !principal.schoolId || principal.sessionValidated !== true)
    return {allowed:false,reason:'INVALID_PRINCIPAL'};
  if (!feature || feature.implementation_status !== FEATURE_STATES.AVAILABLE || feature.platform_enabled !== true)
    return {allowed:false,reason:'FEATURE_UNAVAILABLE'};
  if (!subscription || SUBSCRIPTION_ALLOWED_STATES.indexOf(subscription.status) === -1)
    return {allowed:false,reason:'SUBSCRIPTION_NOT_ACTIVE'};
  const current = now || new Date();
  if (subscription.status === 'TRIAL') {
    const trialEnd = new Date(subscription.trial_ends_at || '').getTime();
    if (!Number.isFinite(trialEnd) || trialEnd <= current.getTime()) return {allowed:false,reason:'TRIAL_EXPIRED'};
  }
  if (subscription.status === 'PAYMENT_DUE') {
    const graceEnd = new Date(subscription.grace_ends_at || '').getTime();
    if (!Number.isFinite(graceEnd) || graceEnd <= current.getTime()) return {allowed:false,reason:'PAYMENT_GRACE_EXPIRED'};
  }
  if (assignment && assignment.enabled === false)
    return {allowed:false,reason:'SCHOOL_DISABLED'};
  const explicitGrant = !!(assignment && assignment.enabled === true &&
    (assignment.source === 'SUPER_ADMIN_GRANT' || assignment.source === 'SUPER_ADMIN_OVERRIDE'));
  if (!planEntitled && !explicitGrant) return {allowed:false,reason:'NOT_ENTITLED'};
  if (assignment && assignment.ends_at) {
    const assignmentEnd = new Date(assignment.ends_at).getTime();
    if (!Number.isFinite(assignmentEnd) || assignmentEnd <= current.getTime()) return {allowed:false,reason:'ASSIGNMENT_EXPIRED'};
  }
  if (assignment && assignment.starts_at) {
    const assignmentStart = new Date(assignment.starts_at).getTime();
    if (!Number.isFinite(assignmentStart)) return {allowed:false,reason:'ASSIGNMENT_NOT_STARTED'};
    if (assignmentStart > current.getTime()) return {allowed:false,reason:'ASSIGNMENT_NOT_STARTED'};
  }
  return {allowed:true,reason:explicitGrant?'SUPER_ADMIN_GRANT':'PLAN_ENTITLEMENT'};
}

function requireTenantMatch_(principal, requestedSchoolId) {
  if (!principal || principal.sessionValidated !== true || !principal.schoolId)
    throw new Error('A validated server-side principal is required.');
  if (requestedSchoolId && requestedSchoolId !== principal.schoolId) {
    const err = new Error('Tenant boundary violation.');
    err.code = 'TENANT_FORBIDDEN'; err.status = 403; throw err;
  }
  return principal.schoolId;
}
