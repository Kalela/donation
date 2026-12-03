import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AuthUser } from "./model";

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser
        }
    }
}


export const verifyToken = (req: Request, res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        return res.status(401).json({ message: 'No token provided' });
    }

    const token = authHeader.split(' ')[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET!);
        req.user = decoded as AuthUser;
        next();
    } catch (error) {
        res.status(403).json({ message: 'Invalid or expired token' });
    }
};