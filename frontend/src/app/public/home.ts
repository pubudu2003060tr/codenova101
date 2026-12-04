import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  template: `
    <section class="hero">
      <h1>Find the right job, and know how to get ready for it</h1>
      <p>
        Upload your CV, compare it with any job, see what you already have and what is missing,
        and get a learning roadmap for your timeframe.
      </p>
      @if (auth.isLoggedIn()) {
        <a [routerLink]="auth.homeUrl()">Go to my dashboard</a>
      } @else {
        <a routerLink="/register" [queryParams]="{ role: 'APPLICANT' }">I am looking for a job</a>
        <a routerLink="/register" [queryParams]="{ role: 'RECRUITER' }">I am hiring</a>
      }
    </section>
  `,
})
export class Home {
  readonly auth = inject(AuthService);
}
