import { Injectable, OnModuleInit, Logger  } from '@nestjs/common';
import { S3Client, PutObjectCommand, DeleteObjectCommand, CreateBucketCommand, HeadBucketCommand, PutBucketPolicyCommand } from '@aws-sdk/client-s3';

@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly bucket = process.env.MINIO_BUCKET || 'expedientes';

  private s3Client = new S3Client({
    region: 'us-east-1',
    endpoint: process.env.MINIO_ENDPOINT || 'http://muni-storage:9000',
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.MINIO_ACCESS_KEY || 'minioadmin',
      secretAccessKey: process.env.MINIO_SECRET_KEY || 'minioadmin',
    },
  });

  async onModuleInit() {
    await this.ensureBucketExists();
  }

  private async ensureBucketExists() {
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.logger.log(`✅ Bucket "${this.bucket}" ya existe`);
    } catch (error: any) {
      if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
        await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`🪣 Bucket "${this.bucket}" creado`);

        // Equivalente a: mc anonymous set download local/expedientes
        const policy = {
          Version: '2012-10-17',
          Statement: [{
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${this.bucket}/*`],
          }],
        };

        await this.s3Client.send(new PutBucketPolicyCommand({
          Bucket: this.bucket,
          Policy: JSON.stringify(policy),
        }));
        this.logger.log(`🌐 Política pública de descarga aplicada`);
      } else {
        this.logger.error(`❌ Error verificando bucket: ${error.message}`);
      }
    }
  }

  async uploadFile(file: Express.Multer.File) {
    const fileName = `${Date.now()}-${file.originalname}`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: 'expedientes',
        Key: fileName,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    );

    return {
      url: `/storage/expedientes/${fileName}`,
      fileName: fileName
    };
  }

  // --- 2. NUEVO MÉTODO PARA BORRAR ---
  async deleteFile(fileName: string) {
    try {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: 'expedientes', // Tu bucket
          Key: fileName,         // El nombre del archivo
        })
      );
      console.log(`🗑️ Archivo eliminado de MinIO: ${fileName}`);
    } catch (error) {
      console.error('⚠️ Error borrando archivo de MinIO:', error);
      // No lanzamos el error para que el usuario sí se borre de la BD aunque falle MinIO
    }
  }
}
