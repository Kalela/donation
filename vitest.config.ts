import { defineConfig } from "vitest/config";

export default defineConfig({
    // TypeORM entities use decorators; make sure esbuild transpiles them.
    esbuild: {
        target: "es2020",
        tsconfigRaw: {
            compilerOptions: {
                experimentalDecorators: true,
                emitDecoratorMetadata: true,
            },
        },
    },
    test: {
        globals: true,
        environment: "node",
        include: ["test/**/*.{test,spec}.ts"],
        setupFiles: ["./test/setup.ts"],
    },
});
