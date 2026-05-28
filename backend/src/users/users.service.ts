import { Injectable } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { PrismaService } from '../prisma.service';
import { StorageService } from '../storage/storage.service';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private storageService: StorageService,
  ) {}

  async create(createUserDto: CreateUserDto) {
    const { profileIds, password, ...rest } = createUserDto;
    const hashedPassword = await bcrypt.hash(password, 10);

    return this.prisma.user.create({
      data: {
        ...rest,
        password: hashedPassword,
        profiles: profileIds?.length
          ? {
              create: profileIds.map((profileId) => ({ profileId })),
            }
          : undefined,
      },
      include: {
        profiles: { include: { profile: true } },
      },
    });
  }

  async findAll() {
    return this.prisma.user.findMany({
      include: {
        profiles: {
          include: {
            profile: true,
          },
        },
      },
    });
  }

  async findOne(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        profiles: {
          include: {
            profile: true,
          },
        },
      },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        profiles: {
          include: {
            profile: true,
          },
        },
      },
    });
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const { profileIds, password, documentUrl, ...rest } = updateUserDto;

    // Manejar archivo anterior si hay nuevo documentUrl
    if (documentUrl) {
      const oldUser = await this.prisma.user.findUnique({ where: { id } });
      if (oldUser?.documentUrl && oldUser.documentUrl !== documentUrl) {
        const oldFileName = oldUser.documentUrl.split('/').pop();
        if (oldFileName) {
          await this.storageService.deleteFile(oldFileName);
        }
      }
    }

    // Preparar datos de actualización
    const updateData: any = { ...rest };
    
    if (documentUrl) {
      updateData.documentUrl = documentUrl;
    }

    if (password) {
      updateData.password = await bcrypt.hash(password, 10);
    }

    // Actualizar profiles si se envían
    if (profileIds !== undefined) {
      // Eliminar asignaciones anteriores
      await this.prisma.userProfile.deleteMany({
        where: { userId: id },
      });

      // Crear nuevas asignaciones
      if (profileIds.length > 0) {
        await this.prisma.userProfile.createMany({
          data: profileIds.map((profileId) => ({
            userId: id,
            profileId,
          })),
        });
      }
    }

    return this.prisma.user.update({
      where: { id },
      data: updateData,
      include: {
        profiles: { include: { profile: true } },
      },
    });
  }

  async remove(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });

    if (user?.documentUrl) {
      const fileName = user.documentUrl.split('/').pop();
      if (fileName) {
        await this.storageService.deleteFile(fileName);
      }
    }

    return this.prisma.user.delete({ where: { id } });
  }
}