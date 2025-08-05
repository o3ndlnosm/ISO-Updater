const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const fs = require('fs-extra');
const path = require('path');
const chalk = require('chalk');

class S3Uploader {
  constructor(config = {}) {
    this.client = new S3Client({
      region: config.region || 'ap-northeast-1',
      credentials: config.credentials ? {
        accessKeyId: config.credentials.accessKeyId,
        secretAccessKey: config.credentials.secretAccessKey,
        sessionToken: config.credentials.sessionToken
      } : undefined
    });
  }

  async uploadToS3(filePath, s3Url, options = {}) {
    try {
      console.log(chalk.blue('開始上傳到 S3...'));
      
      // 解析 S3 URL
      const urlMatch = s3Url.match(/https?:\/\/([^.]+)\.s3[.-]([^.]+)\.amazonaws\.com\/(.+)/);
      if (!urlMatch) {
        throw new Error('無效的 S3 URL 格式');
      }
      
      const bucket = urlMatch[1];
      const region = urlMatch[2];
      const key = decodeURIComponent(urlMatch[3]);
      
      console.log(chalk.gray(`Bucket: ${bucket}`));
      console.log(chalk.gray(`Region: ${region}`));
      console.log(chalk.gray(`Key: ${key}`));
      
      // 獲取檔案資訊
      const stats = await fs.stat(filePath);
      const fileSizeInBytes = stats.size;
      
      console.log(chalk.yellow(`檔案大小: ${this.formatBytes(fileSizeInBytes)}`));
      
      // 創建檔案串流
      const fileStream = fs.createReadStream(filePath);
      
      // 使用 multipart upload 來處理大檔案
      const parallelUploads3 = new Upload({
        client: this.client,
        params: {
          Bucket: bucket,
          Key: key,
          Body: fileStream,
          ContentType: options.contentType || 'application/octet-stream',
          ACL: 'public-read', // 設定為公開讀取
          ...options.extraParams
        },
        
        // 可選配置
        queueSize: 4, // 同時上傳的部分數量
        partSize: 1024 * 1024 * 5, // 每個部分的大小 (5MB)
        leavePartsOnError: false, // 錯誤時不保留已上傳的部分
      });
      
      // 監聽上傳進度
      parallelUploads3.on('httpUploadProgress', (progress) => {
        const percentCompleted = Math.round((progress.loaded * 100) / progress.total);
        process.stdout.write(`\r上傳進度: ${percentCompleted}% (${this.formatBytes(progress.loaded)}/${this.formatBytes(progress.total)})`);
      });
      
      // 執行上傳
      const result = await parallelUploads3.done();
      
      console.log(chalk.green(`\n✓ S3 上傳完成`));
      console.log(chalk.gray(`ETag: ${result.ETag}`));
      console.log(chalk.gray(`位置: ${result.Location || s3Url}`));
      
      // 自動刪除本地檔案（如果啟用）
      if (options.deleteLocalFile) {
        try {
          await fs.remove(filePath);
          console.log(chalk.green(`✓ 本地檔案已刪除: ${filePath}`));
        } catch (deleteError) {
          console.warn(chalk.yellow(`⚠ 無法刪除本地檔案: ${deleteError.message}`));
        }
      }
      
      return {
        success: true,
        bucket,
        key,
        etag: result.ETag,
        location: result.Location || s3Url
      };
      
    } catch (error) {
      console.error(chalk.red('S3 上傳失敗:'), error.message);
      
      // 提供更詳細的錯誤訊息
      if (error.name === 'AccessDenied') {
        console.error(chalk.yellow('請確認你的 AWS 憑證具有上傳到此 S3 bucket 的權限'));
      } else if (error.name === 'NoSuchBucket') {
        console.error(chalk.yellow('S3 bucket 不存在'));
      } else if (error.name === 'InvalidAccessKeyId') {
        console.error(chalk.yellow('無效的 AWS Access Key ID'));
      }
      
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

module.exports = S3Uploader;