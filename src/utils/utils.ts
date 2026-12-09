import axios from 'axios';
import ora from 'ora';
export { default as inquirer } from 'inquirer';
export { default as colors } from 'picocolors';
import { default as cfonts } from 'cfonts';
import inquirer from 'inquirer';
import * as iP from './inquirer-methodes.js';
export { Table } from 'cmd-table';
export { execa } from 'execa';
export { isAxiosError } from 'axios';

export const spinner = ora();

export function isPromptCancel(error: unknown) {
  return (
    error instanceof Error &&
    (error.name === 'ExitPromptError' || error.name === 'AbortPromptError')
  );
}

export class Utils {
  wait(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  logError(error: unknown) {
    console.error('Something went wrong...');
    console.error('Please try again!');

    if (axios.isAxiosError(error)) {
      console.error(error.stack ?? error.message);

      if (error.response) {
        console.error(
          `HTTP ${error.response.status} ${error.response.statusText}`,
        );
        console.error('Response data:');
        console.dir(error.response.data, { depth: null });
      }
    } else if (error instanceof Error) {
      console.error(error.stack ?? error.message);
    } else {
      console.dir(error, { depth: null });
    }
  }

  async runActionMenu(
    choices: { name: string; value: () => unknown }[],
    onBack: () => unknown,
    onCancelAction: () => unknown,
    message?: string,
  ) {
    let answer;
    try {
      answer = await inquirer.prompt(iP.actionMenu(choices, message));
    } catch (error) {
      if (isPromptCancel(error)) {
        await onBack();
        return;
      }
      throw error;
    }

    try {
      await answer['action']();
    } catch (error) {
      if (isPromptCancel(error)) {
        await onCancelAction();
        return;
      }
      throw error;
    }
  }

  async askReturnOrExit(backToMenu: () => unknown, menuName = 'Menu') {
    console.log();
    let answer;
    try {
      answer = await inquirer.prompt(
        iP.actionMenu([
          { name: `Return to ${menuName}`, value: backToMenu },
          { name: 'Exit the application', value: () => this.exitApplication() },
        ]),
      );
    } catch (error) {
      if (isPromptCancel(error)) {
        await backToMenu();
        return;
      }
      throw error;
    }
    await answer['action']();
  }

  exitApplication() {
    console.log('The application will close now.');
    console.log('Return soon! ~meow');
    process.exit(0);
  }

  renderBanner(text: string, options: Record<string, unknown> = {}) {
    try {
      cfonts.say(text, { align: 'center', ...options });
    } catch (error) {
      this.logError(error);
    }
  }
}
