import { DataSource } from "typeorm";
import { User } from "../domain/auth/data/user";
import { Role } from "../domain/auth/data/role";
import { UserRole } from "../domain/auth/data/user_role";
import { Account } from "../domain/ledger/data/account";
import { Charity } from "../domain/charity/data/charity";

export default new DataSource({
    synchronize: false,
    url: process.env.POSTGRES_URI,
    entities: [User, Role, UserRole, Account, Charity],
    migrations: [__dirname + "/migrations/**/*{.js,.ts}"],
    migrationsRun: true,
    migrationsTableName: "migrations",
    migrationsTransactionMode: "all",
    type: "postgres"
})
