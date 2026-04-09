import {App, Modal, PluginSettingTab, Setting} from "obsidian";
import ConfigSyncPlugin from "./main";

export interface ConfigSyncSettings {
	syncFolderName: string;
	autoSync: boolean;
	skipFolders: string;
	autoReload: boolean;
}

export const DEFAULT_SETTINGS: ConfigSyncSettings = {
	syncFolderName: 'obsidian-config',
	autoSync: false,
	skipFolders: '',
	autoReload: false,
}

export class ConfigSyncSettingTab extends PluginSettingTab {
	plugin: ConfigSyncPlugin;

	constructor(app: App, plugin: ConfigSyncPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;

		containerEl.empty();
		containerEl.createEl('h2', {text: 'Config Sync Settings'});

		new Setting(containerEl)
			.setName('Sync folder name')
			.setDesc('The name of the visible folder where config will be synced (relative to vault root)')
			.addText(text => text
				.setPlaceholder('obsidian-config')
				.setValue(this.plugin.settings.syncFolderName)
				.onChange(async (value) => {
					this.plugin.settings.syncFolderName = value || 'obsidian-config';
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Auto-sync on startup')
			.setDesc('Automatically import config from sync folder when Obsidian starts')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.autoSync)
				.onChange(async (value) => {
					this.plugin.settings.autoSync = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Skip folders')
			.setDesc('Comma-separated list of folder paths to skip (relative to .obsidian/). Example: plugins/some-plugin, snippets')
			.addTextArea(text => text
				.setPlaceholder('plugins/plugin-name, themes/custom-theme')
				.setValue(this.plugin.settings.skipFolders)
				.onChange(async (value) => {
					this.plugin.settings.skipFolders = value;
					await this.plugin.saveSettings();
				}));

		new Setting(containerEl)
			.setName('Auto-reload after import')
			.setDesc('Automatically reload Obsidian after importing config to apply changes')
			.addToggle(toggle => toggle
				.setValue(this.plugin.settings.autoReload)
				.onChange(async (value) => {
					this.plugin.settings.autoReload = value;
					await this.plugin.saveSettings();
				}));
	}
}

export class ConfirmImportModal extends Modal {
	onConfirm: (reload: boolean) => void;
	onCancel: () => void;
	autoReload: boolean;

	constructor(app: App, autoReload: boolean, onConfirm: (reload: boolean) => void, onCancel: () => void) {
		super(app);
		this.autoReload = autoReload;
		this.onConfirm = onConfirm;
		this.onCancel = onCancel;
	}

	onOpen() {
		const {contentEl} = this;
		contentEl.createEl('h2', {text: 'Warning: Import Config'});
		contentEl.createEl('p', {
			text: 'This will overwrite your current Obsidian configuration with the contents from the sync folder. '
		});
		contentEl.createEl('p', {
			text: 'Your current config will be replaced. This action cannot be undone.',
			cls: 'mod-warning'
		});

		// Add reload checkbox
		const reloadContainer = contentEl.createDiv({cls: 'setting-item'});
		const reloadInfo = reloadContainer.createDiv({cls: 'setting-item-info'});
		reloadInfo.createDiv({cls: 'setting-item-name', text: 'Reload Obsidian after import'});
		reloadInfo.createDiv({cls: 'setting-item-description', text: 'Required to apply most config changes'});
		const reloadControl = reloadContainer.createDiv({cls: 'setting-item-control'});
		const reloadCheckbox = reloadControl.createEl('input', {
			type: 'checkbox',
			cls: 'checkbox-component'
		}) as HTMLInputElement;
		reloadCheckbox.checked = this.autoReload;

		const buttonContainer = contentEl.createDiv({cls: 'modal-button-container'});

		buttonContainer.createEl('button', {text: 'Cancel', cls: 'mod-secondary'}).addEventListener('click', () => {
			this.close();
			this.onCancel();
		});

		buttonContainer.createEl('button', {text: 'Import and Overwrite', cls: 'mod-warning'}).addEventListener('click', () => {
			this.close();
			this.onConfirm(reloadCheckbox.checked);
		});
	}

	onClose() {
		const {contentEl} = this;
		contentEl.empty();
	}
}