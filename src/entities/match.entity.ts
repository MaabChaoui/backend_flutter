import { Entity, Column, ManyToOne, JoinColumn } from 'typeorm';
import Model from './model.entity';
import { Tournament } from './tournament.entity';
import { Player } from './player.entity';
import { GroupEnumType } from './player.entity';

export enum MatchTypeEnumType {
  GROUP = 'group',
  QUARTER_FINAL = 'quarter_final',
  SEMI_FINAL = 'semi_final',
  FINAL = 'final',
}

@Entity('matches')
export class Match extends Model {
  @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tournament_id' })
  tournament: Tournament;

  @Column()
  tournament_id: string;

  @Column({
    type: 'enum',
    enum: MatchTypeEnumType,
  })
  match_type: MatchTypeEnumType;

  @Column({ type: 'int' })
  match_number: number;

  @Column({
    type: 'enum',
    enum: GroupEnumType,
    nullable: true,
  })
  group_name: GroupEnumType;

  @Column({ nullable: true })
  stage: string;

  @ManyToOne(() => Player, { eager: true })
  @JoinColumn({ name: 'player1_id' })
  player1: Player;

  @Column()
  player1_id: string;

  @ManyToOne(() => Player, { eager: true })
  @JoinColumn({ name: 'player2_id' })
  player2: Player;

  @Column()
  player2_id: string;

  @Column({ type: 'int', nullable: true })
  player1_score: number;

  @Column({ type: 'int', nullable: true })
  player2_score: number;

  @ManyToOne(() => Player, { nullable: true })
  @JoinColumn({ name: 'winner_id' })
  winner: Player;

  @Column({ nullable: true })
  winner_id: string;

  @Column({ type: 'timestamp', nullable: true })
  played_at: Date;

  // Computed properties
  get is_played(): boolean {
    return this.player1_score !== null && this.player2_score !== null;
  }

  get is_draw(): boolean {
    return this.is_played && this.player1_score === this.player2_score;
  }

  // Methods
  setScore(player1_score: number, player2_score: number) {
    this.player1_score = player1_score;
    this.player2_score = player2_score;
    this.played_at = new Date();

    // Determine winner (no draws allowed in knockout matches)
    if (this.match_type !== MatchTypeEnumType.GROUP) {
      if (player1_score > player2_score) {
        this.winner_id = this.player1_id;
      } else if (player2_score > player1_score) {
        this.winner_id = this.player2_id;
      }
    } else {
      // For group matches, winner can be null (draw)
      if (player1_score > player2_score) {
        this.winner_id = this.player1_id;
      } else if (player2_score > player1_score) {
        this.winner_id = this.player2_id;
      } else {
        this.winner_id = null; // Draw
      }
    }
  }

  // Validation
  isValidScore(): boolean {
    if (this.player1_score === null || this.player2_score === null) {
      return false;
    }

    // Scores must be non-negative and max 99
    if (this.player1_score < 0 || this.player2_score < 0 || 
        this.player1_score > 99 || this.player2_score > 99) {
      return false;
    }

    // Knockout matches cannot be draws
    if (this.match_type !== MatchTypeEnumType.GROUP && 
        this.player1_score === this.player2_score) {
      return false;
    }

    return true;
  }
}

// import { Entity, Column, ManyToOne, JoinColumn, Index } from 'typeorm';
// import Model from './model.entity';
// import { Tournament } from './tournament.entity';
// import { Player } from './player.entity';
// import { GroupEnumType } from './player.entity';

// export enum MatchTypeEnumType {
//   GROUP = 'group',
//   QUARTER_FINAL = 'quarter_final',
//   SEMI_FINAL = 'semi_final',
//   FINAL = 'final',
// }

// @Entity('matches')
// export class Match extends Model {
//   @ManyToOne(() => Tournament, { onDelete: 'CASCADE' })
//   @JoinColumn({ name: 'tournament_id' })
//   tournament: Tournament;

//   @Column()
//   tournament_id: string;

//   @Column({
//     type: 'enum',
//     enum: MatchTypeEnumType,
//   })
//   match_type: MatchTypeEnumType;

//   @Column({ type: 'int' })
//   match_number: number;

//   @Column({
//     type: 'enum',
//     enum: GroupEnumType,
//     nullable: true,
//   })
//   group_name: GroupEnumType;

//   @Column({ nullable: true })
//   stage: string;

//   @ManyToOne(() => Player, { eager: true })
//   @JoinColumn({ name: 'player1_id' })
//   player1: Player;

//   @Column()
//   player1_id: string;

//   @ManyToOne(() => Player, { eager: true })
//   @JoinColumn({ name: 'player2_id' })
//   player2: Player;

//   @Column()
//   player2_id: string;

//   @Column({ type: 'int', nullable: true })
//   player1_score: number;

//   @Column({ type: 'int', nullable: true })
//   player2_score: number;

//   @ManyToOne(() => Player, { nullable: true })
//   @JoinColumn({ name: 'winner_id' })
//   winner: Player;

//   @Column({ nullable: true })
//   winner_id: string;

//   @Column({ type: 'timestamp', nullable: true })
//   played_at: Date;

//   // Indexes for performance
//   @Index(['tournament_id', 'match_type'])
//   tournament_match_type_index: void;

//   @Index(['tournament_id', 'group_name'])
//   tournament_group_index: void;

//   // Computed properties
//   get is_played(): boolean {
//     return this.player1_score !== null && this.player2_score !== null;
//   }

//   get is_draw(): boolean {
//     return this.is_played && this.player1_score === this.player2_score;
//   }

//   // Methods
//   setScore(player1_score: number, player2_score: number) {
//     this.player1_score = player1_score;
//     this.player2_score = player2_score;
//     this.played_at = new Date();

//     // Determine winner (no draws allowed in knockout matches)
//     if (this.match_type !== MatchTypeEnumType.GROUP) {
//       if (player1_score > player2_score) {
//         this.winner_id = this.player1_id;
//       } else if (player2_score > player1_score) {
//         this.winner_id = this.player2_id;
//       }
//     } else {
//       // For group matches, winner can be null (draw)
//       if (player1_score > player2_score) {
//         this.winner_id = this.player1_id;
//       } else if (player2_score > player1_score) {
//         this.winner_id = this.player2_id;
//       } else {
//         this.winner_id = null; // Draw
//       }
//     }
//   }

//   // Validation
//   isValidScore(): boolean {
//     if (this.player1_score === null || this.player2_score === null) {
//       return false;
//     }

//     // Scores must be non-negative and max 99
//     if (this.player1_score < 0 || this.player2_score < 0 || 
//         this.player1_score > 99 || this.player2_score > 99) {
//       return false;
//     }

//     // Knockout matches cannot be draws
//     if (this.match_type !== MatchTypeEnumType.GROUP && 
//         this.player1_score === this.player2_score) {
//       return false;
//     }

//     return true;
//   }
// }