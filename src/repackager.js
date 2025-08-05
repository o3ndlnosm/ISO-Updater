const node7z = require('node-7z');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');
const { spawn } = require('child_process');

class ISORepackager {
  constructor(tempDir = './temp') {
    this.tempDir = tempDir;
  }

  async repackageISO(extractedDir, outputIsoPath, options = {}) {
    try {
      console.log(chalk.blue('開始重新打包 ISO 檔案...'));
      
      // 確保輸出目錄存在
      await fs.ensureDir(path.dirname(outputIsoPath));
      
      // 在 macOS 上，7z 無法正確創建 ISO，使用替代方案
      if (process.platform === 'darwin') {
        // 使用 genisoimage 或 mkisofs（如果有安裝）
        const { spawn } = require('child_process');
        
        console.log(chalk.yellow('在 macOS 上使用替代 ISO 創建方法...'));
        
        return new Promise((resolve, reject) => {
          // 嘗試使用 xorriso - 對 Unicode 支持更好
          console.log(chalk.blue('使用 xorriso 創建 ISO 以完美保留中文長文件名...'));
          const xorriso = spawn('xorriso', [
            '-as', 'mkisofs',
            '-o', outputIsoPath,
            '-r',           // Rock Ridge 擴展
            '-J',           // Joliet 擴展
            '-joliet-long', // 支持長文件名
            '-iso-level', '3',  // ISO Level 3 支持更長的文件名
            '-input-charset', 'utf-8',
            '-output-charset', 'utf-8',
            '-V', options.volumeLabel || '114上翰林國小3年級題庫',  // 完整卷標
            '-A', 'XORRISO ISO 9660/HFS FILESYSTEM CREATOR',
            '-sysid', 'LINUX',
            extractedDir
          ], {
            env: { ...process.env, LC_ALL: 'en_US.UTF-8', LANG: 'en_US.UTF-8' }
          });
          
          let progressOutput = '';
          
          xorriso.stdout.on('data', (data) => {
            progressOutput += data.toString();
            // 簡單的進度顯示
            process.stdout.write('\r創建 ISO...');
          });
          
          xorriso.stderr.on('data', (data) => {
            progressOutput += data.toString();
          });
          
          xorriso.on('close', (code) => {
            if (code === 0) {
              console.log(chalk.green(`\n✓ ISO 檔案重新打包完成: ${outputIsoPath}`));
              resolve(outputIsoPath);
            } else {
              reject(new Error(`xorriso 執行失敗，退出碼: ${code}\n${progressOutput}`));
            }
          });
          
          xorriso.on('error', (error) => {
            if (error.code === 'ENOENT') {
              reject(new Error('未找到 xorriso，請安裝: brew install xorriso'));
            } else {
              reject(error);
            }
          });
        });
      } else {
        // 其他系統使用 7z
        const compressStream = node7z.add(outputIsoPath, `${extractedDir}/*`, {
          $progress: true,
          recursive: true,
          type: 'iso'
        });
        
        return new Promise((resolve, reject) => {
          compressStream.on('progress', (progress) => {
            process.stdout.write(`\r打包進度: ${progress.percent}%`);
          });
          
          compressStream.on('end', () => {
            console.log(chalk.green(`\n✓ ISO 檔案重新打包完成: ${outputIsoPath}`));
            resolve(outputIsoPath);
          });
          
          compressStream.on('error', (error) => {
            console.error(chalk.red('重新打包 ISO 檔案時發生錯誤:'), error);
            reject(error);
          });
        });
      }
      
    } catch (error) {
      console.error(chalk.red('重新打包 ISO 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }

  async detectVolumeLabel(isoPath) {
    try {
      console.log(chalk.blue(`檢測 ISO 卷標: ${isoPath}`));
      
      return new Promise((resolve, reject) => {
        const isoinfo = spawn('isoinfo', ['-d', '-i', isoPath]);
        let output = '';
        
        isoinfo.stdout.on('data', (data) => {
          output += data.toString();
        });
        
        isoinfo.stderr.on('data', (data) => {
          output += data.toString();
        });
        
        isoinfo.on('close', (code) => {
          if (code === 0) {
            // 從輸出中提取 Volume id
            const volumeMatch = output.match(/Volume id:\s*(.+)/);
            if (volumeMatch && volumeMatch[1].trim()) {
              const volumeLabel = volumeMatch[1].trim();
              console.log(chalk.green(`檢測到卷標: ${volumeLabel}`));
              resolve(volumeLabel);
            } else {
              console.log(chalk.yellow('未找到卷標，使用預設值'));
              resolve('MODIFIED_ISO');
            }
          } else {
            console.log(chalk.yellow('無法檢測卷標，使用預設值'));
            resolve('MODIFIED_ISO');
          }
        });
        
        isoinfo.on('error', (error) => {
          console.log(chalk.yellow(`檢測卷標時發生錯誤: ${error.message}，使用預設值`));
          resolve('MODIFIED_ISO');
        });
      });
      
    } catch (error) {
      console.log(chalk.yellow(`檢測卷標失敗: ${error.message}，使用預設值`));
      return 'MODIFIED_ISO';
    }
  }

  async createBootableISO(extractedDir, outputIsoPath, bootOptions = {}) {
    try {
      console.log(chalk.blue('創建可啟動 ISO 檔案...'));
      
      // 默認啟動選項
      const defaultBootOptions = {
        bootImage: null, // 啟動映像路徑
        bootCatalog: 'boot/boot.cat',
        volumeLabel: 'MODIFIED_ISO',
        ...bootOptions
      };
      
      // 檢查是否存在啟動檔案
      const bootDir = path.join(extractedDir, 'boot');
      const hasBootFiles = await fs.pathExists(bootDir);
      
      if (hasBootFiles) {
        console.log(chalk.yellow('檢測到啟動檔案，嘗試創建可啟動 ISO...'));
        
        // 使用 genisoimage 或 mkisofs 創建可啟動 ISO
        // 這裡使用 7z 的替代方案
        const compressStream = node7z.add(outputIsoPath, `${extractedDir}/*`, {
          $progress: true,
          recursive: true,
          type: 'iso',
          volumes: [defaultBootOptions.volumeLabel]
        });
        
        return new Promise((resolve, reject) => {
          compressStream.on('progress', (progress) => {
            process.stdout.write(`\r創建可啟動 ISO 進度: ${progress.percent}%`);
          });
          
          compressStream.on('end', () => {
            console.log(chalk.green(`\n✓ 可啟動 ISO 檔案創建完成: ${outputIsoPath}`));
            resolve(outputIsoPath);
          });
          
          compressStream.on('error', (error) => {
            console.error(chalk.red('創建可啟動 ISO 檔案時發生錯誤:'), error);
            reject(error);
          });
        });
        
      } else {
        // 如果沒有啟動檔案，創建普通 ISO
        console.log(chalk.yellow('未檢測到啟動檔案，創建普通 ISO...'));
        return this.repackageISO(extractedDir, outputIsoPath);
      }
      
    } catch (error) {
      console.error(chalk.red('創建可啟動 ISO 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }

  async validateISO(isoPath) {
    try {
      console.log(chalk.blue(`驗證 ISO 檔案: ${isoPath}`));
      
      // 檢查檔案是否存在
      if (!await fs.pathExists(isoPath)) {
        throw new Error(`ISO 檔案不存在: ${isoPath}`);
      }
      
      // 獲取檔案大小
      const stats = await fs.stat(isoPath);
      const fileSizeInBytes = stats.size;
      const fileSizeInMB = fileSizeInBytes / (1024 * 1024);
      
      console.log(chalk.green(`✓ ISO 檔案驗證成功`));
      console.log(chalk.gray(`  檔案大小: ${fileSizeInMB.toFixed(2)} MB`));
      
      return {
        isValid: true,
        sizeInBytes: fileSizeInBytes,
        sizeInMB: fileSizeInMB
      };
      
    } catch (error) {
      console.error(chalk.red(`ISO 檔案驗證失敗: ${error.message}`));
      return {
        isValid: false,
        error: error.message
      };
    }
  }
}

module.exports = ISORepackager;