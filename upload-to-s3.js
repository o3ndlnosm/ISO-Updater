#!/usr/bin/env node

require('dotenv').config();
const S3Uploader = require('./src/s3Uploader');
const chalk = require('chalk');
const fs = require('fs-extra');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function main() {
  try {
    console.log(chalk.cyan('🚀 S3 ISO 上傳工具\n'));
    
    // 檢查檔案是否存在
    const isoPath = 'temp/modified_5grade.iso';
    if (!await fs.pathExists(isoPath)) {
      console.error(chalk.red(`錯誤: 找不到檔案 ${isoPath}`));
      process.exit(1);
    }
    
    // 檢查環境變數
    let accessKeyId = process.env.AWS_ACCESS_KEY_ID;
    let secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
    let sessionToken = process.env.AWS_SESSION_TOKEN;
    const region = process.env.AWS_REGION || 'ap-northeast-1';
    
    // 如果環境變數不存在，提示用戶設定
    if (!accessKeyId || !secretAccessKey) {
      console.log(chalk.yellow('未找到 AWS 憑證環境變數。'));
      console.log(chalk.gray('你可以：'));
      console.log(chalk.gray('1. 創建 .env 檔案並設定 AWS_ACCESS_KEY_ID 和 AWS_SECRET_ACCESS_KEY'));
      console.log(chalk.gray('2. 或者在此次執行中手動輸入憑證\n'));
      
      const useEnv = await question('要創建 .env 檔案嗎？(y/N): ');
      
      if (useEnv.toLowerCase() === 'y') {
        console.log(chalk.yellow('\n請輸入你的 AWS 憑證：'));
        accessKeyId = await question('AWS Access Key ID: ');
        secretAccessKey = await question('AWS Secret Access Key: ');
        sessionToken = await question('AWS Session Token (選填，按 Enter 跳過): ');
        
        // 創建 .env 檔案
        const envContent = `# AWS 憑證
AWS_ACCESS_KEY_ID=${accessKeyId.trim()}
AWS_SECRET_ACCESS_KEY=${secretAccessKey.trim()}
${sessionToken.trim() ? `AWS_SESSION_TOKEN=${sessionToken.trim()}` : '# AWS_SESSION_TOKEN=optional'}
AWS_REGION=${region}

# S3 設定
S3_BUCKET=hanlin-album
S3_REGION=ap-northeast-1`;
        
        await fs.writeFile('.env', envContent);
        console.log(chalk.green('✓ .env 檔案已創建'));
      } else {
        console.log(chalk.yellow('\n請輸入你的 AWS 憑證：'));
        accessKeyId = await question('AWS Access Key ID: ');
        secretAccessKey = await question('AWS Secret Access Key: ');
        sessionToken = await question('AWS Session Token (選填，按 Enter 跳過): ');
      }
    } else {
      console.log(chalk.green('✓ 已從環境變數載入 AWS 憑證'));
    }
    
    console.log(chalk.blue('\n確認上傳資訊：'));
    console.log(chalk.gray(`本地檔案: ${isoPath}`));
    console.log(chalk.gray(`AWS Region: ${region}`));
    console.log(chalk.gray(`目標 URL: https://hanlin-album.s3.ap-northeast-1.amazonaws.com/sources/win/114%E4%B8%8A%E7%BF%B0%E6%9E%97%E5%9C%8B%E5%B0%8F5%E5%B9%B4%E7%B4%9A%E9%A1%8C%E5%BA%AB.3.47.01-x64-ecs-macros-test-runtime-on-cd.iso`));
    
    const confirm = await question('\n確定要上傳嗎？(y/N): ');
    
    if (confirm.toLowerCase() !== 'y') {
      console.log(chalk.yellow('取消上傳'));
      rl.close();
      return;
    }
    
    // 創建上傳器
    const uploader = new S3Uploader({
      region: region,
      credentials: {
        accessKeyId: accessKeyId.trim(),
        secretAccessKey: secretAccessKey.trim(),
        sessionToken: sessionToken?.trim() || undefined
      }
    });
    
    // 執行上傳
    const result = await uploader.uploadToS3(
      isoPath,
      'https://hanlin-album.s3.ap-northeast-1.amazonaws.com/sources/win/114%E4%B8%8A%E7%BF%B0%E6%9E%97%E5%9C%8B%E5%B0%8F5%E5%B9%B4%E7%B4%9A%E9%A1%8C%E5%BA%AB.3.47.01-x64-ecs-macros-test-runtime-on-cd.iso'
    );
    
    console.log(chalk.green('\n🎉 上傳成功！'));
    console.log(chalk.gray(`檔案已上傳到: ${result.location}`));
    
  } catch (error) {
    console.error(chalk.red('\n上傳失敗:'), error.message);
    process.exit(1);
  } finally {
    rl.close();
  }
}

// 執行主程式
main();