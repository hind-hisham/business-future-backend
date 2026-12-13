import { BadRequestException, BadGatewayException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

/** الملف كما يصل من multer (نعرّف الحقول التي نحتاجها فقط) */
export interface UploadedImage {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

export type UploadFolder = 'booths' | 'sponsors' | 'consultants';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/**
 * رفع الصور إلى Cloudinary (التوقيع المباشر عبر REST، بدون حزم إضافية).
 * في قاعدة البيانات نحفظ رابط الصورة فقط (secure_url).
 * المتغيرات المطلوبة: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 * ومن دونها يُرجع الرفع 503 برسالة واضحة وبقية المنصة تعمل (الصور اختيارية).
 */
@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);

  constructor(private readonly config: ConfigService) {}

  private get cloudName() {
    return this.config.get<string>('CLOUDINARY_CLOUD_NAME');
  }
  private get apiKey() {
    return this.config.get<string>('CLOUDINARY_API_KEY');
  }
  private get apiSecret() {
    return this.config.get<string>('CLOUDINARY_API_SECRET');
  }

  get configured(): boolean {
    return !!(this.cloudName && this.apiKey && this.apiSecret);
  }

  async uploadImage(file: UploadedImage | undefined, folder: UploadFolder): Promise<{ url: string; publicId: string }> {
    if (!file) throw new BadRequestException('لم يتم إرسال أي صورة (الحقل المطلوب: file)');
    if (!ALLOWED_TYPES.includes(file.mimetype)) throw new BadRequestException('نوع الصورة غير مدعوم، المسموح: PNG أو JPG أو WebP');
    if (file.size > MAX_IMAGE_BYTES) throw new BadRequestException('حجم الصورة أكبر من 5 ميجابايت');
    if (!this.configured) throw new ServiceUnavailableException('رفع الصور غير مفعّل بعد: أضف مفاتيح Cloudinary في إعدادات الخادم');

    const timestamp = String(Math.floor(Date.now() / 1000));
    const folderPath = `${this.config.get<string>('CLOUDINARY_FOLDER', 'business-future')}/${folder}`;
    // التوقيع: SHA-1 للمعاملات مرتبة أبجديًا (بدون file وapi_key) + الـ secret
    const signature = createHash('sha1').update(`folder=${folderPath}&timestamp=${timestamp}${this.apiSecret}`).digest('hex');

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
    form.append('api_key', this.apiKey as string);
    form.append('timestamp', timestamp);
    form.append('folder', folderPath);
    form.append('signature', signature);

    let res: Response;
    try {
      res = await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`, { method: 'POST', body: form });
    } catch (error) {
      this.logger.error(`cloudinary unreachable: ${error}`);
      throw new BadGatewayException('تعذّر الوصول إلى خدمة الصور، حاول لاحقًا');
    }
    const data = (await res.json().catch(() => ({}))) as { secure_url?: string; public_id?: string; error?: { message?: string } };
    if (!res.ok || !data.secure_url) {
      this.logger.error(`cloudinary upload failed: ${data.error?.message ?? res.status}`);
      throw new BadGatewayException('فشل رفع الصورة، تحقق من إعدادات Cloudinary');
    }
    return { url: data.secure_url, publicId: data.public_id ?? '' };
  }
}
