import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  // Called right after Firebase sign-in. Middleware has already verified the token and set req.ctx.
  @Get('me')
  me(@Req() req: Request) {
    if (!req.ctx) throw new UnauthorizedException();
    return this.auth.me(req.ctx.userId);
  }
}
