import { DataSource } from "typeorm";
import { User } from "../domain/auth/data/user";
import { Role } from "../domain/auth/data/role";
import { UserRole } from "../domain/auth/data/user_role";

export default new DataSource({
    synchronize: true,
    url: process.env.POSTGRES_URI,
    entities: [User, Role, UserRole],
    migrations: [__dirname + "/migrations/**/*{.js,.ts}"],
    migrationsRun: true,
    migrationsTableName: "migrations",
    migrationsTransactionMode: "all",
    type: "postgres"
})
