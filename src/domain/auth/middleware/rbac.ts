import { Request, Response, NextFunction } from "express";


export const verifyRole = (allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Unauthorized access' });
    }

    if (!allowedRoles.some(r => req.user!.roles.includes(r))) {
      return res.status(403).json({ message: 'Access denied' });
    }

    next();
  };
};