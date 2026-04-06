import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../api';
import { UNITS } from '../models';

@Component({
  selector: 'app-convert',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="section-header">
      <h2>Unit Conversion</h2>
      <p>// POST /api/measurements/convert</p>
    </div>
    <div class="card">
      <div class="card-title">Input Quantity <span class="badge badge-post">POST</span></div>
      <div class="form-grid" style="margin-bottom:16px">
        <div class="form-group">
          <label>Category</label>
          <select [(ngModel)]="category" (change)="onCatChange()">
            <option value="length">Length</option>
            <option value="weight">Weight</option>
            <option value="volume">Volume</option>
            <option value="temperature">Temperature</option>
          </select>
        </div>
        <div class="form-group">
          <label>Value</label>
          <input type="number" [(ngModel)]="value" placeholder="e.g. 100" />
        </div>
      </div>
      <div class="form-grid">
        <div class="form-group">
          <label>From Unit</label>
          <select [(ngModel)]="fromUnit">
            <option *ngFor="let u of units" [value]="u">{{ u }}</option>
          </select>
        </div>
        <div class="form-group">
          <label>To Unit</label>
          <select [(ngModel)]="toUnit">
            <option *ngFor="let u of units" [value]="u">{{ u }}</option>
          </select>
        </div>
      </div>
      <button class="btn btn-primary btn-full" (click)="doConvert()">Convert →</button>
      <div *ngIf="loading" class="result-box info show"><span class="spinner"></span> Processing...</div>
      <div *ngIf="result && !loading" class="result-box info show">
        <div class="result-label">Result</div>
        <div class="result-value">{{ result }}</div>
        <div class="result-meta">{{ value }} {{ fromUnit }} → {{ toUnit }}</div>
      </div>
      <div *ngIf="error && !loading" class="result-box error show">
        <div class="result-label">Error</div>
        <div class="result-value" style="font-size:14px">{{ error }}</div>
      </div>
    </div>
  `
})
export class ConvertComponent implements OnInit {
  category = 'length';
  value: number | null = null;
  fromUnit = '';
  toUnit = '';
  units: string[] = [];
  result = '';
  error = '';
  loading = false;

  constructor(private api: ApiService) {}

  ngOnInit() { this.onCatChange(); }

  onCatChange() {
    this.units = UNITS[this.category]?.units || [];
    this.fromUnit = this.units[0] || '';
    this.toUnit   = this.units[1] || this.units[0] || '';
  }

  doConvert() {
    this.result = ''; this.error = '';
    if (this.value === null || this.value === undefined || isNaN(Number(this.value))) {
      this.error = 'Enter a valid number'; return;
    }
    this.loading = true;
    const mType = UNITS[this.category]?.type || 'LengthUnit';

    // Matches original JS: { thisQuantity: { value, unit, measurementType }, targetUnit }
    this.api.post<any>('/api/measurements/convert', {
      thisQuantity: { value: parseFloat(String(this.value)), unit: this.fromUnit, measurementType: mType },
      targetUnit: this.toUnit
    }).subscribe({
      next: (data) => {
        this.loading = false;
        this.result = data.resultValue != null && data.resultUnit
          ? `${data.resultValue} ${data.resultUnit}`
          : (data.result ?? data.resultString ?? data.value ?? 'N/A');
      },
      error: (e) => { this.loading = false; this.error = e.message; }
    });
  }
}
