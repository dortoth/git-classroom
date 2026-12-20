import type { IPlatform } from '../config/interfaces/platform.js';

import * as iP from '../utils/inquirer-methodes.js';
import * as util from '../utils/utils.js';
import type { ManageMembersMenu } from './manage-members-menu.js';
import type { TemplateRepositoryMenu } from './template-repository-menu.js';
import type { StudentRepositoryMenu } from './student-repository-menu.js';
import type { IService } from '../config/interfaces/service.js';

export class MainMenu {
  constructor(
    private readonly utils: util.Utils,
    private readonly membersMenu: ManageMembersMenu,
    private readonly studentRepository: StudentRepositoryMenu,
    private readonly templateRepoMenu: TemplateRepositoryMenu,
  ) {}

  async openMainMenu(platform: IPlatform, service: IService) {
    console.clear();
    await util.inquirer
      .prompt(iP.confirm('loadClassrooms', 'Would you like to load your classrooms?'))
      .then(async (answer) => {
        if (answer['loadClassrooms'] !== true) {
          process.exit(0);
        }
        await this.loadExistingClassrooms(platform, service);
      });
  }

  async loadExistingClassrooms(platform: IPlatform, service: IService) {
    let data;

    try {
      data = await service.loadOrganization(platform.token);
      console.log(data);
    } catch (error) {
      this.utils.logError(error);
      process.exit(1);
    }

    if (data.length === 0) {
      console.log(util.colors.red('Sorry there exist no classroom. Please add one!'));
      process.exit(1);
    }

    console.clear();
    await util.inquirer
      .prompt(
        iP.list(
          'organization',
          'Select a Classroom:',
          data.map((classroom) => ({
            name: `${classroom.name} (${classroom.url})`,
            value: classroom,
          })),
        ),
      )
      .then(async (answer) => {
        platform.owner = answer['organization'].name;
        platform.id = answer['organization'].id;
        await this.openClassroomMenu(platform, service);
      });
  }

  async openClassroomMenu(platform: IPlatform, service: IService) {
    console.clear();
    await this.utils
      .runActionMenu(
        [
          {
            name: 'Manage classroom members',
            value: () => this.membersMenu.manageMembers(platform, service),
          },
          {
            name: 'Manage Template Repository',
            value: () => this.templateRepoMenu.openTemplateRepositoryMenu(platform, service),
          },
          {
            name: 'Manage Repository for Student',
            value: () => this.studentRepository.openStudentRepositoryMenu(platform, service),
          },
          { name: 'Exit the application', value: () => this.exitApplication() },
        ],

        () => this.exitApplication(),
        () => this.openClassroomMenu(platform, service),
      )
      .catch((error) => {
        this.utils.logError(error);
      });
  }

  private exitApplication() {
    this.utils.exitApplication();
  }
}
