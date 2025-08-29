import { Entity, Column, Index, BeforeInsert, OneToMany } from 'typeorm';
import bcrypt from 'bcryptjs';
import Model from './model.entity';
import { Tournament } from './tournament.entity';

export enum RoleEnumType {
  ADMIN = 'admin',
  VIEWER = 'viewer',
}

@Entity('users')
export class User extends Model {
  @Column()
  name: string;

  @Column({ unique: true })
  username: string;

  @Index('email_index')
  @Column({
    unique: true,
  })
  email: string;

  @Column()
  password: string;

  @Column({
    type: 'enum',
    enum: RoleEnumType,
    default: RoleEnumType.VIEWER,
  })
  role: RoleEnumType;

  @Column({
    default: 'default.png',
  })
  photo: string;

  @Column({
    default: false,
  })
  verified: boolean;

  @Column({
    default: 0,
  })
  tournamentsCreated: number;

  @OneToMany(() => Tournament, (tournament: Tournament) => tournament.createdBy)
  tournaments: Tournament[];

  @BeforeInsert()
  async hashPassword() {
    this.password = await bcrypt.hash(this.password, 12);
  }

  static async comparePasswords(
    candidatePassword: string,
    hashedPassword: string
  ) {
    return await bcrypt.compare(candidatePassword, hashedPassword);
  }

  toJSON() {
    return { ...this, password: undefined, verified: undefined };
  }
}