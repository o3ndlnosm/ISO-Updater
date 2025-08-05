const axios = require('axios');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class ISODownloader {
  constructor(tempDir = './temp') {
    this.tempDir = tempDir;
  }

  async downloadISO(url, filename = null) {
    try {
      console.log(chalk.blue('開始下載 ISO 檔案...'));
      
      if (!filename) {
        // 正確解碼 URL 中的中文字符
        const decodedUrl = decodeURIComponent(url);
        filename = path.basename(decodedUrl) || 'downloaded.iso';
      }
      
      const filepath = path.join(this.tempDir, filename);
      
      // 確保temp目錄存在
      await fs.ensureDir(this.tempDir);
      
      // 獲取檔案大小
      const headResponse = await axios.head(url);
      const totalSize = parseInt(headResponse.headers['content-length'] || '0');
      
      console.log(chalk.yellow(`檔案大小: ${this.formatBytes(totalSize)}`));
      
      // 下載檔案
      const response = await axios({
        method: 'GET',
        url: url,
        responseType: 'stream',
        timeout: 0, // 無超時限制
        maxContentLength: Infinity,
        maxBodyLength: Infinity,
        onDownloadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / totalSize);
          process.stdout.write(`\r下載進度: ${percentCompleted}% (${this.formatBytes(progressEvent.loaded)}/${this.formatBytes(totalSize)})`);
        }
      });
      
      const writer = fs.createWriteStream(filepath);
      response.data.pipe(writer);
      
      return new Promise((resolve, reject) => {
        let downloadedSize = 0;
        
        response.data.on('data', (chunk) => {
          downloadedSize += chunk.length;
        });
        
        response.data.on('error', (error) => {
          writer.destroy();
          fs.unlinkSync(filepath);
          reject(new Error(`下載串流錯誤: ${error.message}`));
        });
        
        writer.on('finish', async () => {
          const stats = await fs.stat(filepath);
          const actualSize = stats.size;
          
          console.log(chalk.green(`\n✓ ISO 檔案下載完成: ${filepath}`));
          console.log(chalk.gray(`  預期大小: ${this.formatBytes(totalSize)}`));
          console.log(chalk.gray(`  實際大小: ${this.formatBytes(actualSize)}`));
          
          if (totalSize > 0 && Math.abs(actualSize - totalSize) > 1024) {
            console.log(chalk.yellow(`⚠ 警告: 檔案大小不符，可能未完全下載`));
          }
          
          resolve(filepath);
        });
        
        writer.on('error', (error) => {
          fs.unlinkSync(filepath);
          reject(error);
        });
      });
      
    } catch (error) {
      console.error(chalk.red('下載 ISO 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }
  
  formatBytes(bytes, decimals = 2) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
  }
}

module.exports = ISODownloader;