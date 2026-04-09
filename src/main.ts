import { App, Notice, Plugin, TAbstractFile, TFile, TFolder } from 'obsidian';
import { ConfigSyncSettings, DEFAULT_SETTINGS, ConfigSyncSettingTab, ConfirmImportModal } from "./settings";

export default class ConfigSyncPlugin extends Plugin {
	settings: ConfigSyncSettings;

	async onload() {
		await this.loadSettings();

		// Add commands for config sync
		this.addCommand({
			id: 'export-config',
			name: 'Export config to sync folder',
			callback: () => this.exportConfig()
		});

		this.addCommand({
			id: 'import-config',
			name: 'Import config from sync folder',
			callback: () => this.promptImportConfig()
		});

		// Add settings tab
		this.addSettingTab(new ConfigSyncSettingTab(this.app, this));

		// Auto-sync on startup if enabled
		if (this.settings.autoSync) {
			this.app.workspace.onLayoutReady(() => {
				this.importConfig(this.settings.autoReload);
			});
		}
	}

	onunload() {
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	/**
	 * Get the config folder path (.obsidian)
	 */
	getConfigFolderPath(): string {
		return '.obsidian';
	}

	/**
	 * Get the sync folder path (user-configured visible folder)
	 */
	getSyncFolderPath(): string {
		return this.settings.syncFolderName;
	}

	/**
	 * Get the list of folders to skip from settings
	 */
	getSkipList(): string[] {
		if (!this.settings.skipFolders) return [];
		return this.settings.skipFolders
			.split(',')
			.map(s => s.trim())
			.filter(s => s.length > 0)
			.map(s => s.replace(/^\.obsidian\//, '')); // Remove .obsidian/ prefix if present
	}

	/**
	 * Check if a path should be skipped during export
	 * Only skips this plugin itself and user-defined patterns
	 */
	shouldSkipPathForExport(path: string): boolean {
		// Skip the config-sync plugin folder to avoid issues
		if (path.includes('plugins/config-sync') || path.includes('plugins\\config-sync')) {
			return true;
		}
		return false;
	}

	/**
	 * Check if a folder should be skipped during export
	 */
	shouldSkipFolderForExport(folderPath: string): boolean {
		// Skip the config-sync plugin folder
		if (folderPath.includes('plugins/config-sync') || folderPath.includes('plugins\\config-sync')) {
			return true;
		}
		return false;
	}

	/**
	 * Check user-defined skip patterns
	 */
	shouldSkipByUserPattern(path: string): boolean {
		const skipList = this.getSkipList();
		if (skipList.length === 0) return false;
		
		const relativePath = path.replace(/^\.obsidian\//, '');
		for (const skipPattern of skipList) {
			if (relativePath.startsWith(skipPattern) || 
			    path.includes(`/${skipPattern}/`) || 
			    path.includes(`\\${skipPattern}\\`)) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Recursively list all files in a folder
	 * @param folderPath - Path to list
	 * @param isExport - If true, applies export filters (skips main.js, styles.css, themes)
	 */
	async listFilesRecursively(folderPath: string, isExport: boolean = false): Promise<{ files: string[], folders: string[] }> {
		const files: string[] = [];
		const folders: string[] = [];

		// For export: skip folders that can be re-downloaded
		if (isExport && this.shouldSkipFolderForExport(folderPath)) {
			return { files, folders };
		}

		// Check user-defined skip patterns for both export and import
		if (this.shouldSkipByUserPattern(folderPath)) {
			return { files, folders };
		}

		try {
			const adapter = this.app.vault.adapter;
			const listing = await adapter.list(folderPath);

			// Add direct files
			for (const file of listing.files) {
				let shouldSkip = false;
				
				// For export: skip files that can be re-downloaded
				if (isExport && this.shouldSkipPathForExport(file)) {
					shouldSkip = true;
				}
				
				// Check user-defined skip patterns for both
				if (!shouldSkip && this.shouldSkipByUserPattern(file)) {
					shouldSkip = true;
				}
				
				if (!shouldSkip) {
					files.push(file);
				}
			}

			// Recursively process folders
			for (const folder of listing.folders) {
				let shouldSkip = false;
				
				// For export: skip folders that can be re-downloaded
				if (isExport && this.shouldSkipFolderForExport(folder)) {
					shouldSkip = true;
				}
				
				// Check user-defined skip patterns
				if (!shouldSkip && this.shouldSkipByUserPattern(folder)) {
					shouldSkip = true;
				}
				
				if (!shouldSkip) {
					folders.push(folder);
					const subListing = await this.listFilesRecursively(folder, isExport);
					files.push(...subListing.files);
					folders.push(...subListing.folders);
				}
			}
		} catch (error) {
			// Folder might not exist, that's okay
		}

		return { files, folders };
	}

	/**
	 * Copy a file from source to destination
	 */
	async copyFile(sourcePath: string, destPath: string): Promise<void> {
		const adapter = this.app.vault.adapter;
		const content = await adapter.read(sourcePath);
		await adapter.write(destPath, content);
	}

	/**
	 * Ensure parent directory exists for a file path
	 */
	async ensureParentDir(filePath: string): Promise<void> {
		const adapter = this.app.vault.adapter;
		const lastSlash = filePath.lastIndexOf('/');
		const lastBackslash = filePath.lastIndexOf('\\');
		const separatorIndex = Math.max(lastSlash, lastBackslash);

		if (separatorIndex > 0) {
			const parentDir = filePath.substring(0, separatorIndex);
			try {
				await adapter.mkdir(parentDir);
			} catch (error) {
				// Directory might already exist
			}
		}
	}

	/**
	 * Export config from .obsidian to sync folder
	 */
	async exportConfig(): Promise<void> {
		const notice = new Notice('Exporting config...', 0);

		try {
			const configFolder = this.getConfigFolderPath();
			const syncFolder = this.getSyncFolderPath();
			const adapter = this.app.vault.adapter;

			// Ensure sync folder exists
			try {
				await adapter.mkdir(syncFolder);
			} catch (error) {
				// Folder might already exist
			}

			// Get all files in config folder (apply export filters)
			const { files, folders } = await this.listFilesRecursively(configFolder, true);

			// Create subdirectories in sync folder
			for (const folder of folders) {
				const relativePath = folder.substring(configFolder.length + 1);
				const syncPath = `${syncFolder}/${relativePath}`;
				try {
					await adapter.mkdir(syncPath);
				} catch (error) {
					// Directory might already exist
				}
			}

			// Copy all files
			let copiedCount = 0;
			for (const file of files) {
				const relativePath = file.substring(configFolder.length + 1);
				const syncPath = `${syncFolder}/${relativePath}`;
				await this.ensureParentDir(syncPath);
				await this.copyFile(file, syncPath);
				copiedCount++;
			}

			notice.hide();
			new Notice(`Config exported successfully! ${copiedCount} files copied to ${syncFolder}/`);
		} catch (error: any) {
			notice.hide();
			new Notice(`Export failed: ${error.message}`);
			console.error('Config Sync export error:', error);
		}
	}

    /**
     * Prompt user before importing (to warn about overwriting)
     */
    promptImportConfig(): void {
        new ConfirmImportModal(
            this.app,
            this.settings.autoReload,
            (reload: boolean) => this.importConfig(reload),
            () => new Notice('Import cancelled')
        ).open();
    }

    /**
     * Import config from sync folder to .obsidian
     */
    async importConfig(reload: boolean = false): Promise<void> {
        const notice = new Notice('Importing config...', 0);

        try {
            const configFolder = this.getConfigFolderPath();
            const syncFolder = this.getSyncFolderPath();
            const adapter = this.app.vault.adapter;

            // Check if sync folder exists
            try {
                await adapter.list(syncFolder);
            } catch (error) {
                notice.hide();
                new Notice(`Sync folder "${syncFolder}" not found. Export config first.`);
                return;
            }

            // Get all files in sync folder (no export filters, copy everything)
            const { files, folders } = await this.listFilesRecursively(syncFolder, false);

            if (files.length === 0) {
                notice.hide();
                new Notice(`No files found in sync folder "${syncFolder}"`);
                return;
            }

            // Create subdirectories in config folder
            for (const folder of folders) {
                const relativePath = folder.substring(syncFolder.length + 1);
                const configPath = `${configFolder}/${relativePath}`;
                try {
                    await adapter.mkdir(configPath);
                } catch (error) {
                    // Directory might already exist
                }
            }

            // Copy all files
            let copiedCount = 0;
            for (const file of files) {
                const relativePath = file.substring(syncFolder.length + 1);
                const configPath = `${configFolder}/${relativePath}`;
                await this.ensureParentDir(configPath);
                await this.copyFile(file, configPath);
                copiedCount++;
            }

            notice.hide();
            new Notice(`Config imported successfully! ${copiedCount} files copied. Restart Obsidian to apply all changes.`);

            // Reload after successful import if requested and files were actually imported
            if (reload && copiedCount > 0) {
                (this.app as any).commands.executeCommandById('app:reload');
            }
        } catch (error: any) {
            notice.hide();
            new Notice(`Import failed: ${error.message}`);
            console.error('Config Sync import error:', error);
        }
    }
}