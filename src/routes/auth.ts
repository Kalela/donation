import express, { Router } from "express";
import { User } from "../domain/auth/data/user";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { UserRole } from "../domain/auth/data/user_role";
import { Role } from "../domain/auth/data/role";
import { In } from "typeorm";

const router: Router = express.Router()

router.post('/donor/register', async (req, res) => {
    try {
        const { firstName, lastName, email, password } = req.body ?? {};

        const requiredFields = { firstName, lastName, email, password };
        const invalidFields = Object.entries(requiredFields)
            .filter(([, value]) => value === undefined || value === null || typeof value !== 'string' || value.trim() === '')
            .map(([field]) => field);

        if (invalidFields.length > 0) {
            return res.status(422).json({
                message: `These fields are required and cannot be null or empty: ${invalidFields.join(', ')}`,
            });
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(email)) {
            return res.status(422).json({ message: 'email must be a valid email address' });
        }

        const existingUser = await User.findOneBy({ email });

        if (existingUser) {
            return res.status(400).json({ message: 'User already exists' });
        }

        const donorRole = await Role.findOneBy({ value: "donor" });
        if (!donorRole) {
            return res.status(500).json({ message: "Donor role not seeded" });
        }

        const passwordHash: string = await bcrypt.hash(password, 10);

        const newUser = await User.create({ firstName, lastName, email, password: passwordHash });
        await newUser.save();

        await UserRole.create({
            user_internal_ref: newUser.internal_ref,  // only populated after save()
            role_internal_ref: donorRole.internal_ref,
            status: "active",
        }).save();

        return res.status(201).json({
            message: 'Registration successful!',
            user: {
                internal_ref: newUser.internal_ref,
                firstName: newUser.firstName,
                lastName: newUser.lastName,
                email: newUser.email,
                role: 'donor'
            },
        });
    } catch (error) {
        console.log('Error: ', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const existingUser = await User.findOneBy({ email });


        if (!existingUser) {
            return res.status(404).json({ message: 'Invalid credentials' });
        }

        const isMatch = await existingUser.isValidPassword(password);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const userRoleRows = await UserRole.findBy({
            user_internal_ref: existingUser.internal_ref,
            status: "active",
        });
        const roleRefs = userRoleRows.map((userRole) => userRole.role_internal_ref);

        const roles = roleRefs.length
            ? (await Role.findBy({ internal_ref: In(roleRefs) })).map((role) => role.value)
            : [];

        const token = jwt.sign(
            { internal_ref: existingUser.internal_ref, roles },
            process.env.JWT_SECRET!,
            { expiresIn: '1d' }
        );

        return res.status(200).json({
            message: 'Login successful!',
            token,
        });
    } catch (error) {
        res.status(500).json({ message: 'Internal server error' });
    }
});

export default router