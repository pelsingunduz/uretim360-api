import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { User } from '../modules/users/entities/user.entity';

const required = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} ortam değişkeni eksik. .env dosyasını kontrol edin.`);
  }
  return value;
};

export default new DataSource({
  type: 'postgres',
  host: required('POSTGRES_HOST'),
  port: Number(required('POSTGRES_PORT')),
  username: required('POSTGRES_USER'),
  password: required('POSTGRES_PASSWORD'),
  database: required('POSTGRES_DB'),
  entities: [User],
  migrations: [join(__dirname, 'migrations', '*.js')],
  synchronize: false,
});
