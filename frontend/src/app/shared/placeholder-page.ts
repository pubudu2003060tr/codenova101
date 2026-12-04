import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Stands in for a page that is built in a later phase. The title comes from the route data. */
@Component({
  selector: 'app-placeholder-page',
  template: `
    <header class="page-header">
      <div>
        <h1>{{ title }}</h1>
        <p>This page is not built yet.</p>
      </div>
    </header>
  `,
})
export class PlaceholderPage {
  readonly title: string = inject(ActivatedRoute).snapshot.data['title'] ?? 'Page';
}
