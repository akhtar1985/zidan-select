/*
 * Live field registry shared by the field base, controls and the public facade.
 * Keeping one array here avoids a circular import through ZidanForm.
 */
export const fields = [];

export function register(field) {
  if (fields.indexOf(field) === -1) fields.push(field);
}

export function unregister(field) {
  const index = fields.indexOf(field);
  if (index !== -1) fields.splice(index, 1);
}
