const axios = require('axios');
const fs = require('fs-extra');
const FormData = require('form-data');
const path = require('path');
const chalk = require('chalk');

class ISOUploader {
  constructor() {
    this.uploadMethods = {
      PUT: this.uploadViaPUT.bind(this),
      POST: this.uploadViaPOST.bind(this),
      FTP: this.uploadViaFTP.bind(this),
      CUSTOM: this.uploadViaCustom.bind(this)
    };
  }

  async uploadISO(isoPath, uploadConfig) {
    try {
      console.log(chalk.blue('開始上傳 ISO 檔案...'));
      
      // 檢查檔案是否存在
      if (!await fs.pathExists(isoPath)) {
        throw new Error(`ISO 檔案不存在: ${isoPath}`);
      }
      
      // 獲取檔案大小
      const stats = await fs.stat(isoPath);
      const fileSizeInBytes = stats.size;
      
      console.log(chalk.yellow(`檔案大小: ${this.formatBytes(fileSizeInBytes)}`));
      
      // 根據上傳方法選擇對應的上傳函數
      const uploadMethod = uploadConfig.method || 'PUT';
      const uploadFunction = this.uploadMethods[uploadMethod];
      
      if (!uploadFunction) {
        throw new Error(`不支援的上傳方法: ${uploadMethod}`);
      }
      
      const result = await uploadFunction(isoPath, uploadConfig);
      
      console.log(chalk.green('✓ ISO 檔案上傳完成'));
      
      // 自動刪除本地檔案（如果啟用）
      if (uploadConfig.deleteLocalFile) {
        try {
          await fs.remove(isoPath);
          console.log(chalk.green(`✓ 本地檔案已刪除: ${isoPath}`));
        } catch (deleteError) {
          console.warn(chalk.yellow(`⚠ 無法刪除本地檔案: ${deleteError.message}`));
        }
      }
      
      return result;
      
    } catch (error) {
      console.error(chalk.red('上傳 ISO 檔案時發生錯誤:'), error.message);
      throw error;
    }
  }

  async uploadViaPUT(isoPath, config) {
    const { url, headers = {} } = config;
    
    console.log(chalk.blue(`使用 PUT 方法上傳到: ${url}`));
    
    const fileStream = fs.createReadStream(isoPath);
    const stats = await fs.stat(isoPath);
    
    const response = await axios.put(url, fileStream, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Length': stats.size,
        ...headers
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      onUploadProgress: (progressEvent) => {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / stats.size);
        process.stdout.write(`\r上傳進度: ${percentCompleted}% (${this.formatBytes(progressEvent.loaded)}/${this.formatBytes(stats.size)})`);
      }
    });
    
    console.log('\n');
    return {
      method: 'PUT',
      status: response.status,
      statusText: response.statusText,
      url: url
    };
  }

  async uploadViaPOST(isoPath, config) {
    const { url, headers = {}, fieldName = 'file' } = config;
    
    console.log(chalk.blue(`使用 POST 方法上傳到: ${url}`));
    
    const form = new FormData();
    const fileStream = fs.createReadStream(isoPath);
    const fileName = path.basename(isoPath);
    
    form.append(fieldName, fileStream, {
      filename: fileName,
      contentType: 'application/octet-stream'
    });
    
    const response = await axios.post(url, form, {
      headers: {
        ...form.getHeaders(),
        ...headers
      },
      maxContentLength: Infinity,
      maxBodyLength: Infinity,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          process.stdout.write(`\r上傳進度: ${percentCompleted}%`);
        }
      }
    });
    
    console.log('\n');
    return {
      method: 'POST',
      status: response.status,
      statusText: response.statusText,
      url: url,
      response: response.data
    };
  }

  async uploadViaFTP(isoPath, config) {
    // FTP 上傳需要額外的 FTP 庫
    console.log(chalk.yellow('FTP 上傳功能需要額外實現 FTP 客戶端'));
    throw new Error('FTP 上傳功能尚未實現');
  }

  async uploadViaCustom(isoPath, config) {
    const { customUploadFunction } = config;
    
    if (typeof customUploadFunction !== 'function') {
      throw new Error('自定義上傳函數無效');
    }
    
    console.log(chalk.blue('使用自定義上傳方法...'));
    
    return await customUploadFunction(isoPath, config);
  }

  async verifyUpload(url, expectedSize = null, method = 'HEAD') {
    try {
      console.log(chalk.blue('驗證上傳結果...'));
      
      const response = await axios({
        method: method,
        url: url,
        timeout: 30000
      });
      
      const contentLength = parseInt(response.headers['content-length'] || '0');
      
      console.log(chalk.green('✓ 上傳驗證成功'));
      console.log(chalk.gray(`  遠端檔案大小: ${this.formatBytes(contentLength)}`));
      
      if (expectedSize && contentLength !== expectedSize) {
        console.log(chalk.yellow(`⚠ 警告: 檔案大小不匹配 (預期: ${this.formatBytes(expectedSize)}, 實際: ${this.formatBytes(contentLength)})`));
      }
      
      return {
        verified: true,
        remoteSize: contentLength,
        sizeMatch: expectedSize ? contentLength === expectedSize : true
      };
      
    } catch (error) {
      console.error(chalk.red('驗證上傳結果時發生錯誤:'), error.message);
      return {
        verified: false,
        error: error.message
      };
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

module.exports = ISOUploader;