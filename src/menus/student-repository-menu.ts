import type { IPlatform } from '../config/interfaces/platform.js';
import type { IRepository } from '../config/interfaces/repository.js';
import type { IService } from '../config/interfaces/service.js';
import type { GitHubService } from '../services/github-service.js';
import type { GitLabService } from '../services/gitlab-service.js';
import * as iP from '../utils/inquirer-methodes.js';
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

  async openStudentRepositoryMenu(platform: IPlatform, service: IService) {
    console.clear();
    await this.utils.runActionMenu(
      [
        {
          name: 'Create a new Repository for a Student\n     out of a Template Repository with a Feedback Branch',
          value: () => this.confirmWhichKindOfExercise(platform, service),
        },
        {
          name: 'Create a pull request for a repository of a student',
          value: () => this.createPullRequestForRepo(platform, service),
        },
        {
          name: 'Return to Classroom Menu',
          value: () => this.mainMenu.openClassroomMenu(platform, service),
        },
      ],
      () => this.mainMenu.openClassroomMenu(platform, service),
      () => this.openStudentRepositoryMenu(platform, service),
    );
  }

  async confirmWhichKindOfExercise(platform: IPlatform, service: IService) {
    const kindOfExercise = await util.inquirer.prompt(
      iP.list('typeOfExercise', 'Which kind of exercise is it?', [
        { name: 'Individual work', value: 'individual' },
        { name: 'Group work', value: 'group' },
      ]),
    );

    await this.createARepoForAStudent(platform, service, kindOfExercise['typeOfExercise']);
  }

  async createARepoForAStudent(platform: IPlatform, service: IService, mode: string) {
    console.clear();
    let users;
    try {
      const res = await service.listOrgaMembers(platform);

      if (res === null || res.length === 0) {
        console.log(util.colors.red('Sorry, there are no members in your organisation.'));
        await this.returnOrExit(platform, service);
        return;
      }

      users = res;
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform, service);
      return;
    }

    const selection = await this.askForTemplateAndName(platform, service);
    if (selection === null) return;
    const { template, baseName } = selection;

    const { students } = await util.inquirer.prompt<{ students: string[] }>(
      iP.checkbox(
        'students',
        'Please select the student(s). (Space = select, Enter = confirm)',
        users.map((u) => u.name),
      ),
    );

    try {
      if (mode === 'individual') {
        for (const userName of students) {
          const repoName = `${baseName}-${userName}`;
          const repo = await this.createRepoFromTemplateWithFeedback(
            platform,
            service,
            template,
            repoName,
          );
          await service.addStudentToRepo(platform, repo, userName);
          console.log(
            util.colors.green(
              `The repository ${repoName} for ${userName} was successfully created.`,
            ),
          );
        }
      } else {
        const repo = await this.createRepoFromTemplateWithFeedback(
          platform,
          service,
          template,
          baseName,
        );
        for (const userName of students) {
          await service.addStudentToRepo(platform, repo, userName);
          console.log(
            util.colors.green(`${userName} was added to the group repository ${baseName}.`),
          );
        }
      }
    } catch (error) {
      this.utils.logError(error);
    }

    await this.returnOrExit(platform, service);
  }

  private async askForTemplateAndName(
    platform: IPlatform,
    service: IService,
  ): Promise<{ template: IRepository; baseName: string } | null> {
    console.clear();
    let data;

    try {
      data = await service.loadTemplateRepos(platform);
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform, service);
      return null;
    }

    const allTemplates = await util.inquirer.prompt<{
      templateRepo: IRepository;
    }>(
      iP.list(
        'templateRepo',
        'Please select a template for the repository',
        data
          .filter((repo) => repo.isTemplate)
          .map((repo) => ({
            name: repo.name,
            value: repo,
          })),
      ),
    );

    const nameOfNewRepo = await util.inquirer.prompt(
      iP.input(
        'studentRepo',
        'Please enter the name of the repository.\n',
        (input: string) =>
          /^[A-Za-z0-9._-]{1,100}$/.test(input) ||
          'Only letters, numbers, "-", "_" and "." are allowed (no spaces).',
      ),
    );

    return { template: allTemplates['templateRepo'], baseName: nameOfNewRepo['studentRepo'] };
  }

  private async createRepoFromTemplateWithFeedback(
    platform: IPlatform,
    service: IService,
    template: IRepository,
    repoName: string,
  ): Promise<IRepository> {
    try {
      util.spinner.start(`Creating repository ${repoName}...`);
      const repo = await service.createRepoFromTemplate(platform, template, repoName);

      util.spinner.info('The template is being copied, this can take up to a minute.');
      util.spinner.start(`Waiting until ${repoName} is ready...`);

      const waitTime = platform.provider === 'GitLab' ? 30000 : 3000;
      await this.utils.wait(waitTime);

      try {
        await service.createFeedbackBranch(platform, repo);
      } catch {
        util.spinner.text = `Repository ${repoName} is not ready yet, trying again...`;
        await this.utils.wait(waitTime);
        await service.createFeedbackBranch(platform, repo);
      }

      util.spinner.succeed(`Finished creating the repository ${repoName}.`);
      return repo;
    } catch (error) {
      util.spinner.fail(`Failed to create the repository ${repoName}.`);
      if (util.isAxiosError(error)) {
        console.log(error.response?.status, error.response?.data);
      }
      throw error;
    }
  }

  private async returnOrExit(platform: IPlatform, service: IService) {
    await this.utils.askReturnOrExit(
      () => this.openStudentRepositoryMenu(platform, service),
      'Open Student Repository Menu',
    );
  }

  async createPullRequestForRepo(platform: IPlatform, service: IService) {
    console.clear();
    let data;

    console.log(
      util.colors.bold(
        util.colors.red(
          'Please remember you can only create a pull request if there are changes in the repository.',
        ),
      ),
    );

    console.log(
      util.colors.bold(
        util.colors.red(
          'You should create a pull request when the assignment is almost due or the submission has ended.\n',
        ),
      ),
    );

    await this.utils.wait(500);

    try {
      data = await service.loadStudentRepos(platform);
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform, service);
      return;
    }

    if (data.length === 0) {
      console.log(util.colors.red('Sorry, there are no student repositories yet.'));
      await this.returnOrExit(platform, service);
      return;
    }

    const { repos } = await util.inquirer.prompt<{ repos: IRepository[] }>(
      iP.checkbox(
        'repos',
        'Please select the repositories for the pull request (you can select more than one)',
        data.map((repo) => ({ name: repo.name, value: repo })),
      ),
    );

    for (const repo of repos) {
      try {
        await service.createNewPullRequest(platform, repo);
        console.log(
          util.colors.green('The pull request for ' + repo.name + ' was successfully created.'),
        );
      } catch (error) {
        if (util.isAxiosError(error) && error.response?.status === 422) {
          console.log(
            util.colors.red(
              'Sorry, there are no new commits on the main branch of ' +
                repo.name +
                ' yet - please wait until there are some.',
            ),
          );
        } else {
          console.log(util.colors.red('Creating the pull request for ' + repo.name + ' failed.'));
          this.utils.logError(error);
        }
      }
    }

    await this.returnOrExit(platform, service);
  }
}
