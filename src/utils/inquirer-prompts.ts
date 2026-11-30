// ===================== Login =====================

export const loginQuestion = [
  {
    type: 'rawlist',
    name: 'loginOptions',
    message: 'With which platform would you like to login?',
    choices: ['GitHub', 'GitLab', 'Nothing'],
  },
];

export const continueQuestion = [
  {
    type: 'input',
    name: 'proceed',
    message: 'Would you like to continue with the login? Press enter.',
  },
];

// ===================== Main Menu =====================

export const loadClassrooms = [
  {
    type: 'confirm',
    name: 'loadClassrooms',
    message: 'Would you like to load your classrooms?',
  },
];

// ===================== Manage Members =====================

export const enterEmailOfNewUser = [
  {
    type: 'input',
    name: 'email',
    message:
      'Please enter the email(s) of the new member(s).\n If you want to add more than one person, please separate them by commas!\n',
  },
];

export function enterRole(provider: string) {
  const roles =
    provider === 'GitLab'
      ? [
          { name: 'Student', value: '30' },
          { name: 'Co Teacher', value: '40' },
          { name: 'Teacher', value: '50' },
        ]
      : [
          { name: 'Student', value: 'direct_member' },
          { name: 'Teacher', value: 'admin' },
        ];

  return [
    {
      type: 'rawlist',
      name: 'role',
      message: 'Please enter which role the new member should have.',
      choices: [...roles, { name: 'Return to menu', value: 'back' }],
    },
  ];
}

export const usernameOfDeletedUser = [
  {
    type: 'input',
    name: 'username',
    message:
      'Please enter the username(s) of the member(s) you want to remove.\n If you want to remove more than one person, please separate them by commas! \n',
  },
];

// ===================== Action Menus =====================

export type MenuAction = {
  name: string;
  value: () => unknown;
};

export function actionMenu(choices: MenuAction[], message = 'What would you like to do?') {
  return [
    {
      type: 'rawlist',
      name: 'action',
      message,
      choices,
    },
  ];
}

// ==================== Template Repo =======================

export const enterNameOfTempalteRepo = [
  {
    type: 'input',
    name: 'templateRepo',
    message: 'Please enter the name of the template repository \n',
  },
];

export const emptyTemplateRepi = [
  {
    type: 'confirm',
    name: 'emptyTR',
    message: 'Should the new template repository have a README?',
  },
];

export const enterMessageOfFile = [
  {
    type: 'input',
    name: 'enterMessageOfFile',
    message: 'Please enter the commit message of the file \n',
  },
];

export const enterPathOfFile = [
  {
    type: 'input',
    name: 'enterPathOfFile',
    message: 'Please enter the path of the new file (e.g. README.md or api/api.md) \n',
  },
];

export const enterContentOfFile = (currentContent = '') => [
  {
    type: 'editor',
    name: 'enterContentOfFile',
    message:
      'Please edit the content of the file (opens your editor).\n After saving and closing the editor your changes will be commited \n',
    default: currentContent,
  },
];

// ==================== Student Repo =======================

export const enterNameOfStudentRepo = [
  {
    type: 'input',
    name: 'studentRepo',
    message: 'Please enter the name of the repository.\n',
    validate: (input: string) =>
      /^[A-Za-z0-9._-]{1,100}$/.test(input) ||
      'Only letters, numbers, "-", "_" and "." are allowed (no spaces).',
  },
];
