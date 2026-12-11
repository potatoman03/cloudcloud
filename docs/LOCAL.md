# Open an installed agent in a terminal

This optional launcher runs on macOS and Linux with Node 22 or newer. In WSL, install the Linux binaries inside WSL. Use a trusted shell and trusted project directory. A provider may load project-specific settings, plugins and tools at startup.

## Check installation

From the Cloudcloud checkout, run this command.

```sh
node cli.mjs check
```

The check looks for executable files named `codex`, `claude` and `agy` on absolute entries in your PATH. It does not launch them, inspect login files, query accounts or contact providers. A “found” result only confirms an executable is present. Verify that the first executable for each name belongs to your intended installation. Shell aliases and functions do not count.

## Launch one provider

Install the provider separately from its official source. First review the [subscription and distribution boundaries](COMPLIANCE.md). Replace the example directory with the absolute path to a project you are authorized to share with the provider. Choose **one** command.

```sh
node cli.mjs open codex "/absolute/path/to/project"
node cli.mjs open antigravity "/absolute/path/to/project"
```

For Claude Code, confirm the applicable Anthropic agreement covers your use, including any commercial terms required for product integration. When in doubt, leave this option disabled. After review, the opt-in command is

```sh
node cli.mjs open claude "/absolute/path/to/project" --claude-terms-reviewed
```

The acknowledgement is local to this command. It does not accept terms for you, establish entitlement or change the provider's permission prompts.

## What happens next

Cloudcloud opens the selected executable directly with the project as its working directory. The provider takes over the terminal. Sign in through its own interface if needed. Check the selected account, billing mode, permissions and usage limits before typing a task. Exit through the provider's normal controls to return to the shell. Use the provider's sign-out controls to revoke its login.

The launcher passes no prompts or runtime flags. It requires interactive input, output and error streams. It forwards a limited set of terminal, locale, home, profile path and desktop variables. It excludes API key variables and automatic command hooks such as NODE_OPTIONS. This may make some custom configurations unavailable. Provider settings, keychains and installed integrations can still select a paid account. Cloudcloud does not choose a fallback account, verify billing or impose a spending cap on the independent CLI.

The launcher does not capture terminal output, copy credentials, import a thread, send web requests or provision a VM. The provider itself can access local files, persist its own history, run tools and transmit information under its settings. Use a disposable project with synthetic data for initial testing.

There is no route from the web app to this launcher. Generic ACP clients, Devin sessions, coordinated dispatch and cloud workers are separate planned integrations. The launcher accepts no custom executable, URL or arbitrary provider arguments.

## Offline verification

```sh
node --test cli.test.mjs
```

The tests use temporary fixtures and inspect launch plans. They never start an installed provider or submit a task.
