import { registerEnumType } from '@nestjs/graphql';
import { Platform, SubmissionStatus, UserRole } from 'shared';

registerEnumType(Platform, { name: 'Platform' });
registerEnumType(SubmissionStatus, { name: 'SubmissionStatus' });
registerEnumType(UserRole, { name: 'UserRole' });

export { Platform, SubmissionStatus, UserRole };
