import * as util from '../utils/utils.js';
import * as iP from '../utils/inquirer-methodes.js';
import type { IPlatform } from '../config/interfaces/platform.js';
import type { IFileChange } from '../config/interfaces/files.js';
import type { IRepository } from '../config/interfaces/repository.js';
import type { MainMenu } from './main-menu.js';
import type { GitHubService } from '../services/github-service.js';
import type { IService } from '../config/interfaces/service.js';

export class TemplateRepositoryMenu {
  private mainMenu!: MainMenu;

  constructor(
    private readonly hubService: GitHubService,
    private readonly util: util.Utils,
  ) {}

  setMainMenu(menu: MainMenu) {
    this.mainMenu = menu;
  }

  async openTemplateRepositoryMenu(platform: IPlatform, service: IService) {
    console.clear();
    await this.util.runActionMenu(
      [
        {
          name: 'Create Template Repository',
          value: () => this.createTemplateRepo(platform, service),
        },
        {
          name: "Add, Edit or Delete a Repository's Files",
          value: () => this.listAllReposAndUpdate(platform, service),
        },
        {
          name: 'Return to Classroom Menu',
          value: () => this.mainMenu.openClassroomMenu(platform, service),
        },
      ],
      () => this.mainMenu.openClassroomMenu(platform, service),
      () => this.openTemplateRepositoryMenu(platform, service),
    );
  }

  public async createTemplateRepo(platform: IPlatform, service: IService) {
    console.clear();
    await util.inquirer
      .prompt(iP.input('templateRepo', 'Please enter the name of the template repository \n'))
      .then(async (answer) => {
        if (answer['templateRepo'] === '') {
          console.log(util.colors.red(`Sorry the template name cant be empty - please try again!`));
          await this.util.wait(2000);
          await this.openTemplateRepositoryMenu(platform, service);
          return;
        }
        try {
          const shouldHaveReadme = await util.inquirer.prompt(
            iP.confirm('emptyTR', 'Should the new template repository have a README?'),
          );
          const withReadme: boolean = shouldHaveReadme['emptyTR'];

          const data = await service.createTemplateRepository(
            platform,
            answer['templateRepo'],
            withReadme,
          );

          console.log(util.colors.green(`Template Repository sucessfully created. (${data})`));
          await this.util.askReturnOrExit(
            () => this.openTemplateRepositoryMenu(platform, service),
            'Template Repository Menu',
          );
        } catch (error) {
          if (util.isPromptCancel(error)) throw error;
          console.log(util.colors.red(`Sorry that didnt work - please try again!`));
          await this.util.wait(2000);
          await this.openTemplateRepositoryMenu(platform, service);
        }
      });
  }

  public async listAllReposAndUpdate(platform: IPlatform, service: IService) {
    console.clear();
    let data;
    try {
      data = await service.loadTemplateRepos(platform);
    } catch (error) {
      console.log(util.colors.red(`Sorry there was a error. Please try again`));
      await this.util.wait(2000);
      await this.openTemplateRepositoryMenu(platform, service);
      return;
    }

    if (data.length === 0) {
      console.log(util.colors.red('Sorry there exist no template repository. Please add one!'));
      await this.util.wait(2000);
      await this.openTemplateRepositoryMenu(platform, service);
      return;
    }

    const tempalteRepos = await util.inquirer.prompt(
      iP.list(
        'tempalteRepo',
        'Select a Template Repo:',
        data.map((templateRepo) => ({
          name: templateRepo.name,
          value: templateRepo,
        })),
      ),
    );

    const repo: IRepository = tempalteRepos['tempalteRepo'];

    await this.util.runActionMenu(
      [
        {
          name: 'Do you want to create a new File?',
          value: () => this.createNewFileForTR(platform, service, repo),
        },
        {
          name: 'Edit a existing File',
          value: () => this.listAllFilesAndEdit(platform, service, repo),
        },
        {
          name: 'Delete a existing File',
          value: () => this.listAllFilesAndDelete(platform, service, repo),
        },
        {
          name: 'Return to Template Repository Menu',
          value: () => this.openTemplateRepositoryMenu(platform, service),
        },
      ],
      () => this.openTemplateRepositoryMenu(platform, service),
      () => this.listAllReposAndUpdate(platform, service),
    );
  }

  private async listAllFilesAndEdit(platform: IPlatform, service: IService, repo: IRepository) {
    console.log();
    try {
      const res = (await service.listAllContestOfRepo(platform, repo)).filter(
        (file) => file.type === 'file',
      );
      if (res.length === 0) throw new Error('No files in repository');

      await util.inquirer
        .prompt(
          iP.list(
            'file',
            'Please select a file:',
            res.map((trFile) => ({
              name: trFile.path,
              value: trFile,
            })),
          ),
        )
        .then(async (answer) => {
          await this.editFile(platform, service, repo, answer['file'].path, answer['file'].sha);
        });
    } catch (error) {
      if (util.isPromptCancel(error)) throw error;
      console.log(
        util.colors.red('Sorry it seems like there is no existing file - please add one'),
      );
      await this.util.wait(2000);
      await this.openTemplateRepositoryMenu(platform, service);
    }
  }

  private async listAllFilesAndDelete(platform: IPlatform, service: IService, repo: IRepository) {
    console.log();
    let res;
    try {
      res = (await service.listAllContestOfRepo(platform, repo)).filter(
        (file) => file.type === 'file',
      );
      if (res.length === 0) throw new Error('No files in repository');
    } catch (error) {
      console.log(util.colors.red('Sorry it seems like there is no existing file.'));
      await this.util.wait(2000);
      await this.openTemplateRepositoryMenu(platform, service);
      return;
    }

    const answer = await util.inquirer.prompt(
      iP.list(
        'file',
        'Please select the file you want to delete:',
        res.map((trFile) => ({
          name: trFile.path,
          value: trFile,
        })),
      ),
    );
    const file = answer['file'];

    const sure = await util.inquirer.prompt(
      iP.confirm('deleteFile', 'Are you sure you want to delete ' + file.path + '?', false),
    );

    if (sure['deleteFile'] !== true) {
      await this.openTemplateRepositoryMenu(platform, service);
      return;
    }

    const res1 = await util.inquirer.prompt(
      iP.input('enterMessageOfFile', 'Please enter the commit message for the deletion \n'),
    );

    try {
      await service.deleteFile(platform, repo, file.path, res1['enterMessageOfFile'], file.sha);
      console.log(util.colors.green('The file ' + file.path + ' was successfully deleted.'));
    } catch (error) {
      console.log(util.colors.red('Sorry, deleting the file ' + file.path + ' failed.'));
      this.util.logError(error);
    }

    await this.util.askReturnOrExit(
      () => this.openTemplateRepositoryMenu(platform, service),
      'Template Repository Menu',
    );
  }

  private async editFile(
    platform: IPlatform,
    service: IService,
    repo: IRepository,
    path: string,
    sha: string,
  ) {
    const currentContent = await service.getFileContent(platform, repo, path);
    const { message, content } = await this.askMessageAndContent(currentContent);

    try {
      const file: IFileChange = { path, message, content, sha };
      await service.updateFileContent(platform, repo, file, true);
      console.log(util.colors.green(`The content was sucessfully changed`));

      await this.util.askReturnOrExit(
        () => this.openTemplateRepositoryMenu(platform, service),
        'Template Repository Menu',
      );
    } catch (error) {
      if (util.isPromptCancel(error)) throw error;
      console.log(util.colors.red('Sorry, editing the file ' + path + ' failed.'));
      await this.util.askReturnOrExit(
        () => this.openTemplateRepositoryMenu(platform, service),
        'Template Repository Menu',
      );
    }
  }

  private async createNewFileForTR(platform: IPlatform, service: IService, repo: IRepository) {
    const resPath = await util.inquirer.prompt(
      iP.input(
        'enterPathOfFile',
        'Please enter the path of the new file (e.g. README.md or api/api.md) \n',
      ),
    );
    const path = resPath['enterPathOfFile'].trim();

    if (path === '') {
      console.log(util.colors.red('Sorry the path cant be empty - please try again!'));
      await this.util.wait(2000);
      await this.openTemplateRepositoryMenu(platform, service);
      return;
    }

    const { message, content } = await this.askMessageAndContent();

    try {
      await service.updateFileContent(platform, repo, { path, message, content }, false);
      console.log(util.colors.green(`The file ${path} was successfully created`));
    } catch (error) {
      console.log(util.colors.red('Sorry there was a error please try again'));
    }

    await this.util.askReturnOrExit(
      () => this.openTemplateRepositoryMenu(platform, service),
      'Template Repository Menu',
    );
  }

  private async askMessageAndContent(currentContent = '') {
    const res2 = await util.inquirer.prompt(
      iP.editor(
        'enterContentOfFile',
        'Please edit the content of the file (opens your editor).\n After saving and closing the editor your changes will be commited \n',
        undefined,
        currentContent,
      ),
    );
    const res1 = await util.inquirer.prompt(
      iP.input('enterMessageOfFile', 'Please enter the commit message of the file \n'),
    );

    const message: string = res1['enterMessageOfFile'];
    const content = Buffer.from(res2['enterContentOfFile'], 'utf-8').toString('base64');

    return { message, content };
  }
}
