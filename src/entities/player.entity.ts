import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import Model from './model.entity';
import { Tournament } from './tournament.entity';

export enum GroupEnumType {
  A = 'A',
  B = 'B',
  C = 'C',
  D = 'D',
}

@Entity('players')
export class Player extends Model {
  @Column({ length: 50 })
  name: string;

  @Column({ type: 'int' })
  number: number;

  @Column({
    type: 'enum',
    enum: GroupEnumType,
    nullable: true,
  })
  group: GroupEnumType;

  @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tournament_id' })
  tournament: Tournament;

  @Column()
  tournament_id: string;

  // Player statistics
  @Column({ type: 'int', default: 0 })
  matches_played: number;

  @Column({ type: 'int', default: 0 })
  wins: number;

  @Column({ type: 'int', default: 0 })
  draws: number;

  @Column({ type: 'int', default: 0 })
  losses: number;

  @Column({ type: 'int', default: 0 })
  goals_for: number;

  @Column({ type: 'int', default: 0 })
  goals_against: number;

  @Column({ type: 'int', default: 0 })
  points: number;

  // Computed properties
  get goal_difference(): number {
    return this.goals_for - this.goals_against;
  }

  get stats() {
    return {
      matches_played: this.matches_played,
      wins: this.wins,
      draws: this.draws,
      losses: this.losses,
      goals_for: this.goals_for,
      goals_against: this.goals_against,
      points: this.points,
      goal_difference: this.goal_difference,
    };
  }

  // Reset stats when groups are regenerated
  resetStats() {
    this.matches_played = 0;
    this.wins = 0;
    this.draws = 0;
    this.losses = 0;
    this.goals_for = 0;
    this.goals_against = 0;
    this.points = 0;
  }
}

// import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
// import Model from './model.entity';
// import { Tournament } from './tournament.entity';

// export enum GroupEnumType {
//   A = 'A',
//   B = 'B',
//   C = 'C',
//   D = 'D',
// }

// @Entity('players')
// export class Player extends Model {
//   @Column({ length: 50 })
//   name: string;

//   @Column({ type: 'int' })
//   number: number;

//   @Column({
//     type: 'enum',
//     enum: GroupEnumType,
//     nullable: true,
//   })
//   group: GroupEnumType;

//   @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
//   @JoinColumn({ name: 'tournament_id' })
//   tournament: Tournament;

//   @Column()
//   tournament_id: string;

//   // Player statistics
//   @Column({ type: 'int', default: 0 })
//   matches_played: number;

//   @Column({ type: 'int', default: 0 })
//   wins: number;

//   @Column({ type: 'int', default: 0 })
//   draws: number;

//   @Column({ type: 'int', default: 0 })
//   losses: number;

//   @Column({ type: 'int', default: 0 })
//   goals_for: number;

//   @Column({ type: 'int', default: 0 })
//   goals_against: number;

//   @Column({ type: 'int', default: 0 })
//   points: number;

//   // Indexes for performance
//   @Index(['tournament_id', 'number'])
//   tournament_number_index: void;

//   @Index(['tournament_id', 'name'])
//   tournament_name_index: void;

//   // Computed properties
//   get goal_difference(): number {
//     return this.goals_for - this.goals_against;
//   }

//   get stats() {
//     return {
//       matches_played: this.matches_played,
//       wins: this.wins,
//       draws: this.draws,
//       losses: this.losses,
//       goals_for: this.goals_for,
//       goals_against: this.goals_against,
//       points: this.points,
//       goal_difference: this.goal_difference,
//     };
//   }

//   // Reset stats when groups are regenerated
//   resetStats() {
//     this.matches_played = 0;
//     this.wins = 0;
//     this.draws = 0;
//     this.losses = 0;
//     this.goals_for = 0;
//     this.goals_against = 0;
//     this.points = 0;
//   }
// }