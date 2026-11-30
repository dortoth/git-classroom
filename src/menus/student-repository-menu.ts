import type { IPlatform } from '../config/interfaces/platform.js';
import type { GitHubService } from '../services/github-service.js';
import type { GitLabService } from '../services/gitlab-service.js';
import * as iP from '../utils/inquirer-prompts.js';
import * as util from '../utils/utils.js';
import type { MainMenu } from './main-menu.js';
import type { ManageMembersMenu } from './manage-members-menu.js';

export class StudentRepositoryMenu {
  private mainMenu!: MainMenu;

  constructor(
    private readonly utils: util.Utils,
    private readonly hubService: GitHubService,
    private readonly labService: GitLabService,
  ) {}

  setMainMenu(menu: MainMenu) {
    this.mainMenu = menu;
  }

  async openStudentRepositoryMenu(platform: IPlatform) {
    console.clear();
    await util.inquirer
      .prompt(
        iP.actionMenu([
          {
            name: 'Create a new Repository for a Student out of a Template Repository with a Feedback Branch',
            value: () => this.createARepoForAStudent(platform),
          },
          {
            name: 'Create a pull request for a repository of a student',
            value: () => this.createPullRequestForRepo(platform),
          },
          {
            name: 'Return to Classroom Menu',
            value: () => this.mainMenu.openClassroomMenu(platform),
          },
        ]),
      )
      .then((answer) => answer['action']());
  }

  async createARepoForAStudent(platform: IPlatform) {
    console.clear();
    let users;
    try {
      const res = await this.hubService.getMembersByRole(platform, 'member');
      users = res;
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform);
      return;
    }

    if (users.length === 0) {
      console.log('Sorry, there are no members in your organisation.');
      await this.returnOrExit(platform);
      return;
    }

    const { students } = await util.inquirer.prompt<{ students: string[] }>([
      {
        type: 'checkbox',
        name: 'students',
        message: 'Please select the student(s). (Space = select, Enter = confirm)',
        choices: users.map((u) => u.name),
      },
    ]);

    if (students.length === 0) {
      console.log('No student selected.');
      await this.returnOrExit(platform);
      return;
    }

    const repoName = await this.createRepoFromTempalteWithFeedback(platform);

    for (const userName of students) {
      try {
        console.clear;
        this.hubService.addStudentToRepo(platform, repoName, userName);
        console.log('The repository for the student ' + userName + ' was sucessfully created.');
      } catch (error) {
        this.utils.logError(error);
        await this.returnOrExit(platform);
        return;
      }
    }

    await this.returnOrExit(platform);
  }

  private async createRepoFromTempalteWithFeedback(platform: IPlatform): Promise<string> {
    console.clear();
    let data;

    try {
      data = await this.hubService.loadAllTemplateRepos(platform);
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform);
    }

    const allTemplates = await util.inquirer.prompt<{
      templateRepo: { owner: string; repo: string };
    }>([
      {
        type: 'select',
        name: 'templateRepo',
        message: 'Please select a template for the repository',
        choices: data
          .filter((repo: { is_template: boolean }) => repo.is_template)
          .map((repo: { name: string; owner: { login: string } }) => ({
            name: repo.name,
            value: { owner: repo.owner.login, repo: repo.name },
          })),
      },
    ]);

    const nameOfNewRepo = await util.inquirer.prompt(iP.enterNameOfStudentRepo);

    try {
      util.spinner.start('Creating repository...');
      await this.hubService.createRepoFromTemplate(
        platform,
        allTemplates['templateRepo'],
        nameOfNewRepo['studentRepo'],
      );

      await this.utils.wait(3000);

      const refOfRepo = await this.hubService.getReferenceOfCreatedRepo(
        platform,
        nameOfNewRepo['studentRepo'],
      );

      await this.hubService.createFeedbackBranch(
        platform,
        nameOfNewRepo['studentRepo'],
        refOfRepo.object.sha,
      );
      util.spinner.succeed('Finished creating the repository...');

      return nameOfNewRepo['studentRepo'];
    } catch (error) {
      if (util.isAxiosError(error)) {
        console.log(error.response?.status, error.response?.data);
      }
      throw error;
    }
  }

  private async returnOrExit(platform: IPlatform) {
    await this.utils.askReturnOrExit(
      () => this.openStudentRepositoryMenu(platform),
      'Open Student Repository Menu',
    );
  }

  async createPullRequestForRepo(platform: IPlatform) {}
}
