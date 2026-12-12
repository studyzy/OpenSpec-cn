import { Command } from 'commander';

export function registerPresetCommand(program: Command): void {
  const preset = program
    .command('preset')
    .description('将预设链接到项目')
    .configureHelp({ subcommandTerm: (command) => `${command.name()} ${command.usage()}` });

  // Commander only lets the last argument repeat, so the presets and the repo
  // or path are parsed as one argument.
  preset
    .command('add [preset-and-repo-or-path...]')
    .usage('<preset...> <repo-or-path>')
    .description('从仓库或本地文件夹链接预设')
    .action(async (args: string[]) => {
      const { presetAddCommand } = await import('../../commands/preset.js');
      await presetAddCommand(args);
    });

  preset
    .command('update [repo]')
    .usage('[repo]')
    .description('将已链接的预设更新到其仓库的最新提交')
    .action(async (repo?: string) => {
      const { presetUpdateCommand } = await import('../../commands/preset.js');
      await presetUpdateCommand(repo);
    });

  preset
    .command('extract <preset> <path>')
    .usage('<preset> <path>')
    .description('将项目的配置提取为一个新预设')
    .action(async (name: string, folder: string) => {
      const { presetExtractCommand } = await import('../../commands/preset.js');
      await presetExtractCommand(name, folder);
    });
}
