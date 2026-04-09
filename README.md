# Obsidian Config Sync

An [Obsidian](https://obsidian.md) plugin that syncs your `.obsidian` configuration folder to/from a visible, non-dot folder for easier version control and backup.

## Why This Plugin?

Obsidian stores all configuration in a hidden `.obsidian` folder. This makes it difficult to:
- Version control your settings with Git
- Sync configuration across devices
- Backup and restore your setup

This plugin solves that by syncing your config to a regular visible folder (e.g., `obsidian-config/`) that you can easily track with Git or sync with any file service.

## Features

- **Export config** - Copy all `.obsidian/` contents to a visible sync folder
- **Import config** - Restore config from sync folder back to `.obsidian/`
- **Auto-reload** - Automatically reload Obsidian after import to apply changes
- **Auto-sync on startup** - Optional automatic import when Obsidian starts
- **Selective sync** - Skip specific folders via user-defined patterns
- **Cross-platform** - Works on desktop and mobile

## Installation

### Manual Installation

1. Download the latest release from [GitHub Releases](https://github.com/drindr/obsidian-sync-configuration/releases)
2. Extract to your vault's plugins folder: `<Vault>/.obsidian/plugins/config-sync/`
3. Enable the plugin in **Settings → Community plugins**

## Usage

### Commands

Open the Command Palette (Cmd/Ctrl+P) and search for:

- **Export config to sync folder** - Copies `.obsidian/` to your configured sync folder
- **Import config from sync folder** - Restores config from sync folder to `.obsidian/`

### Settings

| Setting | Description |
|---------|-------------|
| **Sync folder name** | The visible folder name for syncing (default: `obsidian-config`) |
| **Auto-sync on startup** | Automatically import config when Obsidian starts |
| **Auto-reload after import** | Automatically reload Obsidian after importing |
| **Skip folders** | Comma-separated list of paths to skip (relative to `.obsidian/`) |

### Skip Folders Example

In settings, enter patterns like:
```
plugins/dataview, snippets, workspace
```

This will skip:
- `.obsidian/plugins/dataview/`
- `.obsidian/snippets/`
- `.obsidian/workspace`

## Workflow Examples

### Version Control with Git

1. Export your config to `obsidian-config/`
2. Add `obsidian-config/` to your Git repo
3. Commit and push
4. On another device, pull and import

### Backup and Restore

1. Export config to a folder like `obsidian-backup/`
2. Sync that folder with Dropbox/iCloud/etc
3. On a new device, copy the folder and import

## Building from Source

```bash
# Clone the repository
git clone git@github.com:drindr/obsidian-sync-configuration.git
cd obsidian-sync-configuration

# Install dependencies
npm install

# Build
npm run build

# The output will be in dist/
```

## Development

```bash
# Watch mode for development
npm run dev
```

## License

MIT License - See [LICENSE](LICENSE) for details.

## Contributing

Pull requests are welcome! Please feel free to submit issues or feature requests.

## Acknowledgments

This plugin was built using the [Obsidian Sample Plugin](https://github.com/obsidianmd/obsidian-sample-plugin) as a starting point.
