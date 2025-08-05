const asar = require('@electron/asar');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class AsarReplacer {
  constructor(tempDir = './temp') {
    this.tempDir = tempDir;
  }

  async replaceAsarFile(targetAsarPath, newAsarPath) {
    try {
      console.log(chalk.blue('開始替換 asar 檔案...'));
      
      // 檢查新的 asar 檔案是否存在
      if (!await fs.pathExists(newAsarPath)) {
        throw new Error(`新的 asar 檔案不存在: ${newAsarPath}`);
      }
      
      // 檢查目標 asar 檔案是否存在
      if (!await fs.pathExists(targetAsarPath)) {
        throw new Error(`目標 asar 檔案不存在: ${targetAsarPath}`);
      }
      
      // 創建備份
      const backupPath = `${targetAsarPath}.backup`;
      await fs.copy(targetAsarPath, backupPath);
      console.log(chalk.yellow(`✓ 已創建備份: ${backupPath}`));
      
      // 替換檔案
      await fs.copy(newAsarPath, targetAsarPath);
      console.log(chalk.green(`✓ asar 檔案替換完成: ${targetAsarPath}`));
      
      return {
        targetPath: targetAsarPath,
        backupPath: backupPath,
        success: true
      };
      
    } catch (error) {
      console.error(chalk.red('替換 asar 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }

  async validateAsarFile(asarPath) {
    try {
      console.log(chalk.blue(`驗證 asar 檔案: ${asarPath}`));
      
      // 嘗試讀取 asar 檔案結構
      const files = asar.listPackage(asarPath);
      
      console.log(chalk.green(`✓ asar 檔案有效，包含 ${files.length} 個檔案`));
      
      return {
        isValid: true,
        fileCount: files.length,
        files: files.slice(0, 10) // 只返回前10個檔案名稱作為樣例
      };
      
    } catch (error) {
      console.error(chalk.red(`asar 檔案驗證失敗: ${error.message}`));
      return {
        isValid: false,
        error: error.message
      };
    }
  }

  async extractAsarContents(asarPath, extractDir) {
    try {
      console.log(chalk.blue(`提取 asar 檔案內容到: ${extractDir}`));
      
      // 確保提取目錄存在
      await fs.ensureDir(extractDir);
      
      // 提取 asar 檔案
      asar.extractAll(asarPath, extractDir);
      
      console.log(chalk.green(`✓ asar 檔案內容提取完成`));
      
      return extractDir;
      
    } catch (error) {
      console.error(chalk.red('提取 asar 檔案內容時發生錯誤:'), error.message);
      throw error;
    }
  }

  async createAsarFromDirectory(sourceDir, outputAsarPath) {
    try {
      console.log(chalk.blue(`從目錄創建 asar 檔案: ${sourceDir} -> ${outputAsarPath}`));
      
      // 確保輸出目錄存在
      await fs.ensureDir(path.dirname(outputAsarPath));
      
      // 創建 asar 檔案
      await asar.createPackage(sourceDir, outputAsarPath);
      
      console.log(chalk.green(`✓ asar 檔案創建完成: ${outputAsarPath}`));
      
      return outputAsarPath;
      
    } catch (error) {
      console.error(chalk.red('創建 asar 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }
}

module.exports = AsarReplacer;