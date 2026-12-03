export const input = (
  name: string,
  message: string,
  validate?: (val: string) => boolean | string,
  defaultValue?: string,
) => [{ type: 'input' as const, name, message, validate, default: defaultValue }];

//For long lists
export const list = <T>(
  name: string,
  message: string,
  choices: { name: string; value: T }[],
  defaultValue?: T,
) => [{ type: 'select' as const, name, message, choices, default: defaultValue }];

//For short lists
export const rawList = <T>(
  name: string,
  message: string,
  choices: { name: string; value: T }[],
  defaultValue?: T,
) => [{ type: 'rawlist' as const, name, message, choices, default: defaultValue }];

export const actionMenu = (
  choices: { name: string; value: () => unknown }[],
  message = 'What would you like to do?',
) => [{ type: 'rawlist' as const, name: 'action', message, choices }];

export const confirm = (name: string, message: string, defaultValue?: boolean) => [
  { type: 'confirm' as const, name, message, default: defaultValue },
];

export const editor = (
  name: string,
  message: string,
  validate?: (val: string) => boolean | string,
  defaultValue?: string,
) => [{ type: 'editor' as const, name, message, validate, default: defaultValue }];

export const checkbox = (name: string, message: string, choices: any[]) => [
  {
    type: 'checkbox' as const,
    name,
    message,
    choices,
    validate: (a: unknown[]) => a.length > 0 || 'Select at least one.',
  },
];
