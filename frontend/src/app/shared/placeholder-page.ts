import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

/** Stands in for a page that is built in a later phase. The title comes from the route data. */
@Component({
  selector: 'app-placeholder-page',
  template: `
    <h1>{{ title }}</h1>
    <p>This page is not built yet.</p>
  `,
})
export class PlaceholderPage {
  readonly title: string = inject(ActivatedRoute).snapshot.data['title'] ?? 'Page';
}
