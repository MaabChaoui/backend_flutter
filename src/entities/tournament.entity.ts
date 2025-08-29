import { Entity, Column, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import Model from './model.entity';
import { User } from './user.entity';
import { Player } from './player.entity';
import { Match } from './match.entity';
import { Group } from './group.entity';

export enum SportEnumType {
  SOCCER = 'soccer',
  TENNIS = 'tennis',
  GOLF = 'golf',
  SKI = 'ski',
}

export enum TournamentStatusEnumType {
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum TournamentStageEnumType {
  GROUP_STAGE = 'group_stage',
  ROUND_OF_16 = 'round_of_16',
  QUARTER_FINALS = 'quarter_finals',
  SEMI_FINALS = 'semi_finals',
  FINAL = 'final',
}

@Entity('tournaments')
export class Tournament extends Model {
  @Column({ length: 100 })
  name: string;

  @Column({
    type: 'enum',
    enum: SportEnumType,
    default: SportEnumType.SOCCER,
  })
  sport: SportEnumType;

  @Column({ type: 'date' })
  start_date: Date;

  @Column({ type: 'date' })
  end_date: Date;

  @Column({
    type: 'enum',
    enum: TournamentStatusEnumType,
    default: TournamentStatusEnumType.UPCOMING,
  })
  status: TournamentStatusEnumType;

  @Column({
    type: 'enum',
    enum: TournamentStageEnumType,
    default: TournamentStageEnumType.GROUP_STAGE,
  })
  current_stage: TournamentStageEnumType;

  @Column({ nullable: true })
  banner_image_url: string;

  @ManyToOne(() => User, { eager: true })
  @JoinColumn({ name: 'created_by' })
  createdBy: User;

  @Column()
  created_by: string;

  @OneToMany(() => Player, (player: Player) => player.tournament)
  players: Player[];

  @OneToMany(() => Match, (match: Match) => match.tournament)
  matches: Match[];

  @OneToMany(() => Group, (group: Group) => group.tournament)
  groups: Group[];
}