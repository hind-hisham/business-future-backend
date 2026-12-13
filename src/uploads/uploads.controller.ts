import { Controller, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { ADMINS, CLINIC_MANAGERS } from '../auth/auth.types';
import { Public, Roles } from '../auth/decorators';
import { MAX_IMAGE_BYTES, UploadedImage, UploadsService } from './uploads.service';

const fileBody = { schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } };
const interceptor = () => FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES } });

/** كل endpoint يستقبل multipart/form-data بحقل واحد اسمه file ويُرجع { url, publicId } */
@ApiTags('uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @Public()
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  @Post('booth-image')
  @UseInterceptors(interceptor())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @ApiOperation({ summary: 'رفع صورة لنموذج البوث (عام، قبل إنشاء الحساب). PNG/JPG/WebP حتى 5MB' })
  boothImage(@UploadedFile() file?: UploadedImage) {
    return this.uploads.uploadImage(file, 'booths');
  }

  @ApiBearerAuth()
  @Roles(...ADMINS)
  @Post('sponsor-logo')
  @UseInterceptors(interceptor())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @ApiOperation({ summary: 'رفع شعار راعٍ (الإدارة فقط)' })
  sponsorLogo(@UploadedFile() file?: UploadedImage) {
    return this.uploads.uploadImage(file, 'sponsors');
  }

  @ApiBearerAuth()
  @Roles(...CLINIC_MANAGERS)
  @Post('consultant-photo')
  @UseInterceptors(interceptor())
  @ApiConsumes('multipart/form-data')
  @ApiBody(fileBody)
  @ApiOperation({ summary: 'رفع صورة مستشار (الإدارة ومسؤول العيادات)' })
  consultantPhoto(@UploadedFile() file?: UploadedImage) {
    return this.uploads.uploadImage(file, 'consultants');
  }
}
