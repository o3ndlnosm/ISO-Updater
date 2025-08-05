#!/usr/bin/env node

require('dotenv').config();
const { S3Client, PutObjectAclCommand } = require('@aws-sdk/client-s3');
const chalk = require('chalk');

async function fixS3Permissions() {
  try {
    console.log(chalk.cyan('🔧 修復 S3 檔案權限\n'));
    
    const client = new S3Client({
      region: 'ap-northeast-1',
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
        sessionToken: process.env.AWS_SESSION_TOKEN
      }
    });
    
    const bucket = 'hanlin-album';
    const key = 'sources/win/114上翰林國小5年級題庫.3.47.01-x64-ecs-macros-test-runtime-on-cd.iso';
    
    console.log(chalk.blue('設定檔案為公開讀取...'));
    
    const command = new PutObjectAclCommand({
      Bucket: bucket,
      Key: key,
      ACL: 'public-read'
    });
    
    await client.send(command);
    
    console.log(chalk.green('✓ 權限修復完成！'));
    console.log(chalk.gray(`檔案現在可以公開存取: https://hanlin-album.s3.ap-northeast-1.amazonaws.com/${encodeURIComponent(key)}`));
    
  } catch (error) {
    console.error(chalk.red('修復權限失敗:'), error.message);
    
    if (error.name === 'AccessDenied') {
      console.error(chalk.yellow('你的 AWS 憑證可能沒有修改 ACL 的權限'));
    }
    
    throw error;
  }
}

// 執行修復
fixS3Permissions().catch(console.error);