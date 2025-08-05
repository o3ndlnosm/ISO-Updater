const node7z = require('node-7z');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class ISOExtractor {
  constructor(tempDir = './temp') {
    this.tempDir = tempDir;
  }

  async extractISO(isoPath, extractDir = null) {
    try {
      console.log(chalk.blue('開始提取 ISO 檔案...'));
      
      if (!extractDir) {
        const isoName = path.basename(isoPath, '.iso');
        extractDir = path.join(this.tempDir, `${isoName}_extracted`);
      }
      
      // 確保提取目錄存在
      await fs.ensureDir(extractDir);
      
      // 使用 7z 提取 ISO，指定字符編碼
      const extractStream = node7z.extractFull(isoPath, extractDir, {
        $progress: true,
        recursive: true,
        $cherryPick: ['*'],
        charset: 'UTF-8'  // 指定字符編碼為 UTF-8
      });
      
      return new Promise((resolve, reject) => {
        extractStream.on('progress', (progress) => {
          process.stdout.write(`\r提取進度: ${progress.percent}%`);
        });
        
        extractStream.on('end', () => {
          console.log(chalk.green(`\n✓ ISO 檔案提取完成: ${extractDir}`));
          resolve(extractDir);
        });
        
        extractStream.on('error', (error) => {
          console.error(chalk.red('提取 ISO 檔案時發生錯誤:'), error);
          reject(error);
        });
      });
      
    } catch (error) {
      console.error(chalk.red('提取 ISO 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }

  async findAsarFiles(extractDir) {
    try {
      console.log(chalk.blue('搜索 asar 檔案...'));
      
      const asarFiles = [];
      
      const findAsarRecursive = async (dir) => {
        const items = await fs.readdir(dir);
        
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const stat = await fs.stat(fullPath);
          
          if (stat.isDirectory()) {
            await findAsarRecursive(fullPath);
          } else if (path.extname(item) === '.asar') {
            const relativePath = path.relative(extractDir, fullPath);
            asarFiles.push({
              fullPath,
              relativePath,
              name: item
            });
          }
        }
      };
      
      await findAsarRecursive(extractDir);
      
      console.log(chalk.yellow(`找到 ${asarFiles.length} 個 asar 檔案:`));
      asarFiles.forEach((file, index) => {
        console.log(chalk.gray(`  ${index + 1}. ${file.relativePath}`));
      });
      
      return asarFiles;
      
    } catch (error) {
      console.error(chalk.red('搜索 asar 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }
}

module.exports = ISOExtractor;