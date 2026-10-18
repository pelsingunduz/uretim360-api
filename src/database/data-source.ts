import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { databaseConfig } from './database.config';

// Migration ve seed komutlarının kullandığı bağlantı.
export default new DataSource(databaseConfig((name) => process.env[name]));
