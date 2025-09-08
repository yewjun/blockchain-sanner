import {
  ArgumentMetadata,
  BadRequestException,
  HttpStatus,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { plainToClass } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { EServiceErrorCode } from 'src/shared/enums/service-error-codes.enum';

export const validationErrorsFormatter = (
  validationErrors: ValidationError[],
) => {
  const messages = {};
  if (validationErrors.length) {
    validationErrors.map((item) => {
      const objKeys = Object.keys(item.constraints);
      messages[item.property] = messages[item.property] || [];
      objKeys.map((constraint) => {
        messages[item.property].push(item.constraints[constraint]);
      });
    });
  }
  return messages;
};

@Injectable()
export class GlobalValidationPipe implements PipeTransform<any> {
  async transform(value: any, metadata: ArgumentMetadata) {
    const { metatype } = metadata;
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }
    const object = plainToClass(metatype, value);
    const errors = await validate(object);
    if (errors.length > 0) {
      const formattedErrors = validationErrorsFormatter(errors);
      const errorResponse = {
        errorCode: EServiceErrorCode.VALIDATION_ERROR,
        statusCode: HttpStatus.BAD_REQUEST,
        error: formattedErrors,
      };
      throw new BadRequestException(errorResponse);
    }
    return value;
  }

  private toValidate = (metatype): boolean => {
    const types = [String, Number, Array, Boolean, Object];
    return !types.includes(metatype);
  };
}
